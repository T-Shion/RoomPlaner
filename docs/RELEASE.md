# madolune 公開手順

## 掲載用の文面と画像

**家具を置いて、歩いてみよう。**

madolune（マドルーン）は、無料・登録不要の3D家具配置シミュレーターです。ベッドと机を置いたら、椅子を引ける？ ソファの横を通れる？ 手持ちの家具の寸法を入力し、2Dで通路を測って、3Dで部屋の中を歩けます。引っ越しや模様替えの前に、いくつかの配置を比べてみてください。

**SNS告知案**

6畳にベッドとデスクを置いたら、通り道はどのくらい残る？ 「madolune」で、家具を実寸で並べて部屋の中を歩いてみよう。無料・登録不要。まずは6畳の作例から。

告知末尾には正式URLの /tips/six-tatami/ を追加。SNS用のイメージ図は [share.png](../web/public/share.png)、ロゴは [logo.svg](../web/public/logo.svg)、アイコンは [icon.svg](../web/public/icon.svg)。操作例には [6畳](../web/src/planner/rooms/0.png)・[4.5畳](../web/src/planner/rooms/4.png)・[10畳](../web/src/planner/rooms/2.png) の実際のテンプレート画像を使う。

## 公開前の確認

- [ ] madolune、マドルーン の名称・類似商標を [J-PlatPat](https://www.j-platpat.inpit.go.jp/) で確認。候補 madolune.jp / madolune.com は取得可否・更新料とも未確認。
- [ ] 正式なHTTPSのホスト名を1つ決める。www の有無を統一する。別ホストの保存は引き継がれない。
- [ ] 運営者名、規約の画像共有範囲、配信事業者のログと解析設定を実態に合わせて確認する。文面は web/tools/site.mjs で編集。
- [ ] README と DEVELOPMENT_PLAN の受入手順でPCとスマホ実機を確認。自動保存・復元、PNG、30/42/54点での動作、縦横表示とタッチ操作を記録。
- [ ] 通常ビルドは noindex。検索除外は閲覧制限にはならない。確認はローカルまたはアクセス制限付きの環境で行う。

## 本番用ファイルを作る

プロジェクト直下の新しい PowerShell で実行。表示用の2項目には実際の公開情報だけを入力する。この操作で外部へ送信することはない。

```powershell
$env:SITE_URL = (Read-Host '正式URL（httpsで始まり末尾のスラッシュなし）').Trim()
$env:SITE_OPERATOR = (Read-Host '公開する運営者名').Trim()
$env:SITE_RELEASE = '1'
try {
    npm.cmd --prefix web test
    if ($LASTEXITCODE) { throw 'テスト失敗' }
    npm.cmd --prefix web run build
    if ($LASTEXITCODE) { throw 'ビルド失敗' }
    node web/tools/check-site.mjs
    if ($LASTEXITCODE) { throw '配信確認失敗' }
} finally {
    Remove-Item Env:SITE_RELEASE
}
```

確認は npm.cmd --prefix web run start で行う。通常の start.ps1 はプレビュー用に再ビルドするため、本番用ファイルを作成後は配信まで使わない。

## 公開を決めた後

1. Cloudflare Workers Static Assets を想定。web/wrangler.jsonc は web/dist だけを配信する。既存 Worker は roomplaner、正式URLは https://madolune.com。GitHub の main から web をルートとして npm run build、npx wrangler deploy で配信。問い合わせ窓口は設置しない。ドメイン購入・契約・外部公開は個別に判断する。
2. 公開承認後、Cloudflare にログイン済みの環境で web ディレクトリから npx wrangler deploy を実行し、正式ドメインを接続する。旧ZIP、検証用 dist-check、dist-release-check、ソースや設定ファイルをアップロードしない。
3. HTTPS、別ホストからの転送、404応答、robots.txt、sitemap.xml、正規URL、SNSカード、キャッシュと圧縮、初回表示と再訪を確認する。トップと記事に noindex が残っていないことを確認する。
4. [Search Console](https://search.google.com/search-console/) で正式ドメインの所有権を確認し、sitemap.xml を送信。URL検査でトップと3記事を確認する。
5. 更新前のデプロイ版を記録し、問題があれば Cloudflare で直前の正常版に戻す。端末内の保存データはデプロイの復元対象外。更新時には以前の案を開いて確認する。

参考資料は [Cloudflareの静的サイト配信](https://developers.cloudflare.com/workers/static-assets/get-started/) と [Googleのサイトマップガイド](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=ja)。
