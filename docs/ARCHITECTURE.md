# アーキテクチャ
## 構成
React + TypeScript（UI、2Dカスタム間取り編集、ページ説明、状態表示）、TypeScript の部屋モデル（確定設計データ、家具操作、衝突、履歴）、Three.js（3D生成、描画、カメラ、画像出力）を同じブラウザタブ内で動かす。PoC は WebGL 2 と Vite を使用する。Tailwind CSS・Lucide Icons と静的ホスティング（Cloudflare Pages 等）は候補。バージョンとビルド設定は POC.md に記録する。

React画面に描画用の canvas を置き、操作ボタンはHTML/CSSで描画。Reactが先に初期選択を表示し、その間にThree.jsと部屋モデルを動的に読み込む。非対応端末では3Dの起動を避ける。

## 通信仕様（実装提案）
専用Bridgeを設け、Reactから部屋モデル側へJSON文字列で操作を送信し、結果やイベントをJSONで返す。毎フレームの送信は行わない。ドラッグ中の描画は3D側で完結し、確定時に状態を通知する。2D編集途中はReact、確定時に部屋モデルへ一括送信。2D俯瞰はThree.jsの正投影カメラを初期案とし、2D間取り編集とは区別する。

要求: {requestId, type, payload}。応答: {requestId, ok, stateVersion, error, payload}。イベント: {type, stateVersion, payload}。名称は提案。
- CreateRoom / UpdateRoom / ResizeEdge / AddObject / ApplyFurnitureStyle / UpdateObject / DeleteObject / DuplicateObject / AddFixture / UpdateFixture / DeleteFixture
- SetView / SetEyeHeight / SetLighting / SetBulb / CameraCommand / WalkKeys / LockPointer / ExitWalk / Undo / Redo / ExportImage / GetState
- Ready / SelectionChanged / StateChanged / OperationRejected / ExportCompleted
起動完了まで操作を無効化または待機。失敗時は確定状態を変えずReact表示を戻す。状態の連番で古い応答を識別。編集操作は順序を保つ。カメラ、目線の高さ、照明、選択は履歴に含めない。SetEyeHeight は室内体験で、SetLighting と SetBulb は3D・室内体験で受け付ける。表示設定の変更時にも最新の値をReactに返す。室内体験の歩行方向はキーボードと画面の方向ボタンを合わせ、押下・解放・フォーカス喪失など入力変更時だけ部屋モデル側へ送る。

## リポジトリ
本実装は web/src/planner/ に置く。app.tsx、ui.tsx、PlanDraft.tsx が React 画面、bridge.ts が JSON の操作とイベント、model.ts が確定状態と履歴、polygon.ts と collision.ts が形状検証と移動制限を担当する。engine.ts は入力、stage.ts は描画と視点の同期を担当する。位置と寸法のプレビューは確定時だけ部屋モデルに反映する。

EdgeLengths.tsx は床の各辺の長さを表示する。部屋の編集では壁IDと長さ（m）を ResizeEdge で渡し、間取りの下書きでは同じ edgeEdit.ts の計算をReactの履歴に適用する。stage.ts は投影した辺の位置をCSS変数で渡し、家具のハンドルも画面座標に合わせる。itemEdit.ts がサイズ変更と上下移動を計算し、操作終了時に UpdateObject で確定する。室内のマウス固定はブラウザの pointerlockchange で同期し、固定の解除と ExitWalk を分ける。

catalog.ts にスタイルの配色と役割を定義し、series.ts、designs.ts、collection.ts、foliage.ts、decoration.ts、everyday.ts で部材と形を作り分ける。tools/thumbs.mjs が実際の形状から一覧画像を生成する。左で選んだ追加用スタイルは React が保持し、AddObject でモデルに渡す。ApplyFurnitureStyle は家具と小物をまとめて1回の履歴に確定する。小物の初期位置は collision.ts の onTabletop または initialWallPosition で計算し、通常の追加と同じ検証を行う。

parts.ts は部品の色と材質を分け、同じ材質の三角形をまとめる。upholstery.ts と foliage.ts は布製品と植栽を生成する。surfaces.ts は描画用の木目、布地、塗り壁のテクスチャを生成してステージ内で共有する。家具の寸法を変更したときにテクスチャ座標を実寸に合わせる。interior.ts は室内体験用の天井、天井灯、設計変更時の床の陰影を担当する。浮動小数点の描画に対応する環境では、室内の一点から各面64 pxの環境マップを作り、設計・照明の変更時だけ更新する。歩行中は再利用し、2D・3D編集では適用しない。scene.ts が窓の大きさと向きに応じた光を設定する。outdoors.ts が外の風景を生成する。これらの描画要素は履歴・衝突・編集対象には含めない。

joinery.ts は窓とドアを開口の寸法に合わせて生成する。bounce.ts は室内体験を開始するときに、設計が変わっていれば床・壁・天井の各面について拡散光、床の反射、室内灯の寄与を計算する。各面のマップは1 mあたり10画素を目安に各辺を4～96画素に収める。時間帯と点灯状態が変わると色を更新する。編集画面では適用せず、歩行中は再計算しない。

web/src/main.tsx は別起動する PoC の入口。web/src/room/ の基本形状と計測コードを再利用する。web/test/ は自動テスト、web/verify/ は描画検証、web/tools/ はローカル配信と静止画生成。node_modules、生成ビルド、秘密情報はGit管理外。旧版の unity/ は現行のビルドに含めない。

## 2026-12-18 家具の階層選択

既存の library を維持し、variants.ts の選定表を inventory に統合する。型番ごとの形状は variantMesh.ts で生成し、既存モデルの再利用と同じ外寸正規化を行う。プレビューはビルド前に生成する。室内灯の追加点光源は最大2灯を維持する。

## 2026-12-18 床・壁と窓からの自然光

床板は12列を3.05 × 1.8 mで繰り返し、色と凹凸を分離する。既存の粗さ用テクスチャの赤に溝の深さ、緑に粗さを格納する。塗り壁は周期的に補間した大小の粒を重ねる。凸角では壁の外側の端だけを延ばし、内法や開口を動かさず影の隙間を抑える。

室内体験では最大の窓に合わせた平行光を使う。窓ごとの拡散光と床からの一次反射は従来どおり面積上位8窓までとし、窓装飾ごとの透過率は見た目に基づく近似とする。昼・夕方の反射位置は窓の中心高さと光の角度から見積もり、床の外や壁で遮られた位置からの反射を除く。夜の床からの日射反射はゼロとする。部屋の設計変更後に室内体験に入るときに光の寄与を計算し、時間帯と照明の変更時に既存のライトマップを更新する。方位・緯度・日時からの日照計算は行わない。

## スマホ描画
主入力がタッチでホバーなしの場合に限り、描画バッファを最大110万画素、DPR上限1.5とする。操作中の平均フレーム間隔が800msの区間で27msを超えると解像度倍率を1、0.8、0.64の順に下げる。18ms未満の区間が4回続けば1段階戻す。CSS座標、素材、影、照明は共通。

## マイルーム
Reactは確定したスナップショットの設計バージョン・照明・目線の変更時だけ localStorage に保存する。キーは roomly.v1. と部屋ID。別タブ等による更新を検出した場合は別案として保存する。読み込み失敗は部屋ごとに隔離。容量不足などは未保存と表示し、再試行を案内する。

## テンプレートの描画
web/tools/roomThumbs.mjs が部屋モデルとThree.jsのジオメトリから480×340のPNGを生成する。テンプレート一覧は画像を遅延読み込みし、WebGLを追加起動しない。
照明設定は lighting.bulbs に備え付け天井灯（ceiling）または配置IDをキーとして保存。未設定は点灯・100%・暖色。一括消灯は設定を保持する。スライダーは確定時に SetBulb を送る。直接光は天井灯に加え点灯かつ明るさが正の配置器具から配置順で最大2灯。発光部と室内体験の反射光には全灯を反映する。ライトマップ用の座標を設計変更時に記録し、歩行時には再合成しない。

## 仕上げ
Parts に仕上げ種別と独立した部位を記録。色は頂点属性で変え、描画グループは引き続き材質で集約する。家具形状・スタイルを変更したら npm.cmd --prefix web run thumbs で画像と partIndex.ts の両方を、npm.cmd --prefix web run rooms で部屋の画像を更新する。床・壁の追加パターンは初回のみ生成し共有。床材の向きは主UVだけ変更し、影と間接光のUVを維持する。

### 家具素材と陰影（2026-12-19）
surfaces.ts で木の色と、導管の凹凸（赤）・粗さ（緑）を別画像に生成する。各画像はステージで共有し終了時に破棄する。金属の研磨方向は木目と同じ部品の長軸判定で保持。棚の背板を段ごとに分割して影を頂点色に持たせ、布の縁と棚奥の明暗も生成時に計算する。棚の明暗は開口方向に基づく固定の近似。室内体験では床の既存の遮蔽マップに接触部と周辺のぼかしを描き、床から離れると接触部を早く減衰させる。毎フレームの描画パスや光源は追加しない。
