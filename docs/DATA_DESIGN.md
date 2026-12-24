# データ設計
内部単位 m、角度度。X横、Y高さ、Z奥行き。画面入力はcmとm²、広さには畳数も使用できる。換算は暫定で1畳 ＝ 1.62 m²。畳数と辺の長さは表示用に算出し、設計データには重複して保存しない。IDは一意。家具の原点は底面中心を提案。床面Y=0。

| 型 | 項目 |
|---|---|
| Room | id, vertices（x,zの順序付き配列）, ceilingHeight, floorArea（派生値）, floorColor, wallColor, flooring, floorTurn, wallpaper, accents（壁ID別の paper と color）, ceilingColor, trimColor |
| Wall | id, startVertex, endVertex, thickness（長さ・角度は派生） |
| WallFixture | id, type（door/window）, wallId, offset（壁始点からの距離）, width, height, bottomHeight, color |
| PlaceableObject | id, name, category（generic/decor/custom/fixed）, modelId, style（standard/modern/natural/minimal/nordic/japandi/hotel/industrial/korean）, position（x,y,z）, rotation（Y軸）, width, depth, height, color, partColors（部位別）, fabric |
| DesignState | room, walls, fixtures, objects |

表示設定は履歴の外で部屋モデルが管理し、Snapshot に eyeHeight（m、初期1.5）、lighting（daylight は day/dusk/night、indoor は真偽値）を含める。初期は昼・消灯。家具の style と color は設計に含め、複製・履歴復元の対象とする。 追加時は AddObject の payload に従来どおりモデルIDを指定し、同じ階層の style は省略時に standard を使う。一括変更は ApplyFurnitureStyle の payload に style の値を渡す。 小物の追加時だけ任意の surfaceId に天板となる家具のIDを指定できる。初期位置と回転を確定後、参照は保持しない。

家具の isLocked は省略時false。部屋単位の保存レコードには識別子、名前、更新時刻、更新識別子、Design、照明、目線を持つ。壁は頂点から復元する。テンプレートとカスタムは同じRoom構造を使う。テンプレート識別子や編集種別は必要に応じて状態に追加する。色はJSONで扱いやすいHEX文字列を提案。

頂点は重複・自己交差なし、面積正、3点以上。同じ向きに正規化。床面積は頂点から算出し指定面積と矛盾しないようにする。壁のIDは編集で対応が維持できる場合は維持する。壁の分割・削除で設備の対応を保持できない場合は変更拒否を初期案とする。

TypeScript の部屋モデルが確定状態の唯一の管理主体。Three.js のシーンはその状態から描画する。Reactの表示用コピーと編集ドラフトは分離。Undo/Redoは状態の深いコピーを保持し、履歴からシーンを再構築できるようにする。

## 2026-12-18 家具の階層選択

既存品は従来の modelId を維持し、新規品に候補番号を使う。Item.mirrored はL字の左右反転、Fixture.treatment は J01〜J07 の窓装飾を表す省略可能な値。ChangeVariant は同じカテゴリの modelId を受け取り、検証に成功したときだけ履歴を1件追加する。

## タッチ操作の状態
ポインターIDと指の座標、開いたパネル、解像度の段階は一時状態とし、部屋モデルと履歴には記録しない。非HTTPSのLAN確認時にrandomUUIDが使えない環境では16バイトの乱数を16進文字列にして識別子に使う。

### キッチンの寸法互換（2026-12-19）
新しく配置する kitchen は raisedTap が true で、height は水栓込みの全高（既定1.20 m）。従来のデータでは省略され、保存した全高に収まる低い金具を使う。描画形状のキャッシュキーでも区別する。

壁掛けの絵には mount（wallId、offset を m で保持）を付加し、壁と奥行きから座標・向きを算出。旧データは空きがあれば読み込み時に最寄りの壁に取り付け、収まらない旧データは位置を維持する。コピー情報はタブ内の一時データ。

## 家具のグループと天板
Item の任意の groupId は同一グループを示す。surfaceId は置き場所の家具の ID。指定時は follow が false の場合だけ追従を止める。従来の保存データに位置から関係を推定して追加することはない。複製したセットはグループと家具の ID を振り直す。親だけ削除した場合は残った小物の参照を外す。選択中の ID、個別編集、複数選択モードは保存しない。
