# 残タスク(サービスページの加筆)※完了

SOA-C03で頻出なのに説明が薄い10ページに、仕組みの説明を加筆する。
各ページとも、加筆は2章「主な機能・特徴」を中心に行い、必要に応じて図(diagrams.py の記法)・6章「試験・実務でのポイント」・関連する用語へのリンクも更新する。
終わった項目は `[x]` にし、ページの項目がすべて終わったら `sh deploy.sh "○○ページを加筆"` で公開する。

## 1. VPC(src/services/vpc.html)
- [x] サブネットの予約IP(5つ)と「1サブネット=1AZ」(詳細は用語ページ cidr へリンク)
- [x] Elastic IP(詳細は用語ページ eni-elastic-ip へリンク)
- [x] VPCピアリング(詳細は用語ページ vpc-peering へリンク)
- [x] VPCエンドポイントの2種類(詳細は用語ページ vpc-endpoint へリンク)
- [x] NATゲートウェイはAZ単位のため、AZごとに作って冗長化する
- [x] セキュリティグループ同士の参照(送信元にSGを指定)
- [x] エフェメラルポート(ネットワークACLの戻り通信)
- [x] Reachability Analyzer(到達性の分析)

## 2. ELB(src/services/elb.html)
- [x] ターゲットグループとターゲットタイプ(インスタンス/IP/Lambda/ALB)
- [x] ヘルスチェックの設定項目(パス・間隔・しきい値・成功コード)
- [x] クロスゾーン負荷分散(ALBは既定で有効、NLBは既定で無効)
- [x] 登録解除の遅延(Connection Draining)
- [x] スティッキーセッション
- [x] 内部向け/インターネット向け
- [x] アクセスログ(S3へ出力)
- [x] SNI(1つのリスナーで複数の証明書)
- [x] WAFとの連携

## 3. IAM(src/services/iam.html)
- [x] ポリシーJSONの例(Effect/Action/Resource/Condition)(詳細は用語ページ iam-policy-evaluation へリンク)
- [x] 評価ロジック(明示的なDenyが最優先)
- [x] マネージドポリシーとインラインポリシー
- [x] アクセス許可の境界(Permissions Boundary)
- [x] IAM Access Analyzer
- [x] 認証情報レポート
- [x] IAM Identity Centerを別のサービスページとして作成し、パーミッションセットの説明を移す

## 4. S3(src/services/s3.html)
- [x] バケット・キー・プレフィックス(フォルダは実在しない)
- [x] バージョニング(単独の機能として)
- [x] ライフサイクルルール
- [x] ブロックパブリックアクセス
- [x] 既定の暗号化(SSE-S3)(詳細は用語ページ encryption へリンク)
- [x] Object Lock
- [x] 静的ウェブサイトホスティング
- [x] マルチパートアップロード
- [x] CORS
- [x] イベント通知の送信先としてのEventBridge

## 5. EC2(src/services/ec2.html)
- [x] キーペア
- [x] ユーザーデータ
- [x] インスタンスメタデータとIMDSv2
- [x] 停止・休止・終了の違い(終了保護も)
- [x] ステータスチェック(システム/インスタンス)と自動復旧
- [x] T系インスタンスのCPUクレジット(標準/unlimited)
- [x] RI(Standard/Convertible)とSavings Plans(Compute/EC2 Instance)の種類
- [x] スポットインスタンスの中断通知(2分前)

## 6. RDS(src/services/rds.html)
- [x] DBサブネットグループ
- [x] パラメータグループ/オプショングループ
- [x] メンテナンスウィンドウ
- [x] 暗号化(作成時のみ。後からはスナップショットのコピーで)
- [x] ストレージの自動スケーリング
- [x] Multi-AZのDNS切り替え(エンドポイントは変わらない)
- [x] Performance Insights(と拡張モニタリング)
- [x] Blue/Green Deployments
- [x] 停止は最大7日(過ぎると自動で起動)

## 7. CloudFront(src/services/cloudfront.html)
- [x] ビヘイビア(パスごとのオリジン・設定)
- [x] キャッシュキーとキャッシュポリシー(オリジンリクエストポリシーも)
- [x] 無効化(Invalidation)
- [x] 署名付きURL/署名付きCookie
- [x] 地理的制限
- [x] オリジンフェイルオーバー(オリジングループ)
- [x] CloudFront FunctionsとLambda@Edgeの比較

## 8. CloudFormation(src/services/cloudformation.html)
- [x] 組み込み関数(!Ref・!GetAtt・!Sub・!FindInMap・!Join など)
- [x] Export/ImportValue(スタック間の参照)
- [x] ロールバックとスタックの状態(UPDATE_ROLLBACK_FAILED など)
- [x] cfn-init/cfn-signal/CreationPolicy(WaitCondition)
- [x] UpdatePolicy(Auto Scalingグループの更新)
- [x] 終了保護

## 9. Lambda(src/services/lambda.html)
- [x] 呼び出し方式3種(同期/非同期/イベントソースマッピング)と、再試行・DLQ・送信先(デスティネーション)の関係
- [x] 実行ロール(とリソースベースのポリシー)
- [x] VPC接続するとインターネットに出るにはNATゲートウェイが必要

## 10. EBS(src/services/ebs.html)
- [x] スナップショットは増分であること
- [x] Data Lifecycle Manager(DLM)
- [x] ごみ箱(Recycle Bin)
- [x] 既存の暗号化されていないボリュームを暗号化する手順
- [x] Elastic Volumes(オンラインでのサイズ・タイプ変更とファイルシステムの拡張)
- [x] ボリュームタイプごとの性能値(gp3のベースラインなど)

# 残タスク(デザインの問題点)※完了

PC幅(1000px)とスマホ幅(375px)で表示を確認して見つけた、デザイン上の問題点。対応したら `[x]` にする。

## 読みやすさ・ナビゲーション
- [x] 長いページ(S3・EC2・CloudFormationなど、2章の小見出しが10〜20個)にページ内目次がない。ページ冒頭に h3 へのリンク一覧を build.py で自動生成する
- [x] h2・h3 にアンカー(id)がなく、特定の節へのリンクを共有できない。見出しに id を自動で付ける
- [x] 長いページで先頭に戻る手段がない(「ページの先頭へ」リンクや、ヘッダーの固定表示を検討)
- [x] 6章「試験・実務でのポイント」が長くなり(S3は約20項目)、一覧で見渡しにくい。テーマごとに小見出しで分けるか、2章の各節の末尾に分散させる
- [x] サイト全体の検索がない(絞り込みはサービス一覧のみ)。用語・ユースケースの一覧にも絞り込みを付けるか、全ページ横断の検索を作る
- [x] サービスの一覧(チップ表示)では lead が見えず、知らないサービスが何かを判断できない。ホバー時の title 属性や、カテゴリ説明の追加を検討
- [x] ページ上部のカテゴリ表示(例:「ストレージ」)がリンクになっておらず、同じカテゴリの一覧に戻れない
- [x] トップページがカード4枚だけで、下半分が空白。試験分野ごとの学習の入口や、最近更新したページの一覧を置く

## スマホでの表示
- [x] 図(SVG)の最小幅が520pxのため、スマホでは図の右側が切れ、横スクロールできることが分かりにくい。スクロールできることを示す影やヒントを付けるか、図を縦長にする
- [x] 図が縮小されると文字が小さくなる(12pxの補足行がスマホでは約8pxになる)。補足行の文字を大きくするか、横に長い図(ノード5個以上の横並び)を2段に組み直す
- [x] 表の最小幅が480px・見出しセルが折り返し禁止のため、列の多い表(EBSの性能値、Lambdaの呼び出し方式など)はスマホで大きく横スクロールが必要。列の多い表は縦並びのカード表示に切り替える
- [x] ヘッダーのナビゲーションが4項目(サービス・用語・ユースケース・リンク集)になり、スマホではサイト名と2段に折り返す。短い表記や折りたたみメニューを検討

## 見た目の一貫性
- [x] `strong.em`(赤字の強調)の色がCSS変数ではなく直書きで、エラー・NGを表す赤(--danger)と同じ色のため「注意」と「誤り」の区別がつかない。強調用の色を別の変数で定義する
- [x] 太字(strong)が1段落に何か所もあり、強調が多すぎてどこが重要か分かりにくいページがある。1段落あたりの強調を絞るルールを決める
- [x] 表の列幅が表ごとに内容任せで、同じ種類の表が並ぶと列の位置がずれる(リンク集の表は対応済み)
- [x] 図の配色の意味(accent=中心、ok=成功・推奨、ng=失敗・非推奨、blue=外部・利用者)が決まっておらず、ページによって使い方がばらつく。CLAUDE.md に配色のルールを書く
- [x] キャプションの文字(13px・薄い灰色)がダークモードで読みにくい。コントラストを上げる

## アクセシビリティ・その他
- [x] リンクやボタンにキーボード操作時のフォーカス表示(:focus-visible)のスタイルがない
- [x] `<meta name="theme-color">` が暗い色に固定で、ライトモードでもブラウザのアドレスバーが暗くなる。ライト用・ダーク用を media 属性で出し分ける
- [x] 印刷用のスタイル(@media print)がなく、ダークモードの背景色のまま印刷される・図や表がページの途中で切れる
- [x] ページの説明(`<meta name="description">`)がなく、共有時や検索結果に説明が出ない。lead を使って出力する
- [x] 各ページに最終更新日がなく、情報がいつ時点のものか分からない(AWSは仕様の変更が多い)。git の更新日を build.py で表示する

# 残タスク(SOA-C03の対象サービスのページ追加)※完了

試験ガイド(SOA-C03)の In-Scope AWS Services にあり、ページがなかったサービスを追加する。
- [x] 分析:Amazon Data Firehose
- [x] クラウド財務管理:AWS Cost Explorer、AWS Cost and Usage Reports、Savings Plans
- [x] コンピューティング:Amazon EC2 Image Builder
- [x] ストレージ:AWS Storage Gateway
- [x] ネットワーク:Amazon VPC IP Address Manager(IPAM)、AWS Client VPN、Route 53 Resolver DNS Firewall、Amazon Application Recovery Controller(ARC)
- [x] セキュリティ:Amazon GuardDuty、Amazon Inspector、AWS WAF、AWS Shield、AWS Network Firewall、AWS Security Agent
- [x] マネジメントとガバナンス:AWS Control Tower、AWS DevOps Agent
- [x] デベロッパーツール:Kiro
- [x] 機械学習と人工知能:Amazon Bedrock

# 残タスク(ユースケースを各グループ10件に増やす)※完了

SOA-C03の出題範囲(タスクステートメント)に沿った、運用担当者の視点のユースケースを追加する。
- [x] 監視・ログ・自動修復:外形監視と誤報の少ないアラーム、AWS Healthイベントへの対応、コンテナの監視、分散トレース、EC2・EBSの性能改善、RDSの性能改善
- [x] 信頼性・事業継続:SQSによる分離、キャッシュ、AZの切り離し(ゾーンシフト)、DynamoDBのスケーリングとPITR、RDSのPITR、S3のデータ保護
- [x] デプロイ・自動化:State Managerによる構成管理、ゴールデンAMI、CloudFormationの安全な更新、ドリフト検出、ECSの安全なデプロイ、定時の停止・起動
- [x] セキュリティ・コンプライアンス:Identity CenterによるSSO、AccessDeniedの調査と最小権限、脆弱性管理、GuardDutyによる自動隔離、WAFによるWebの保護
- [x] ネットワーク・コンテンツ配信:IPAMによるCIDRの払い出し、VPCエンドポイント、外向き通信の制限、ハイブリッドDNS、Client VPN、Route 53のルーティングポリシー

# 残タスク(SOA-C03の前提知識の用語ページ追加)※完了

多くの問題で前提になるのに説明がなかった概念を、用語ページとして追加する。関連するサービスページの「関連する用語」からもリンクする。
- [x] CloudWatchアラームの状態と評価(cloudwatch-alarm-states)
- [x] IAMロールと一時的な認証情報(iam-roles-credentials)
- [x] iam:PassRoleとサービスにリンクされたロール(iam-passrole)
- [x] TerraformとGit(terraform-git)
- [x] スロットリングとリトライ(throttling-retry)
- [x] イベント駆動の自動修復(event-driven-remediation)
- [x] cron式とrate式(cron-rate-expressions)
- [x] HTTPステータスコードと切り分け(http-status-codes)
- [x] TLS終端と証明書の配置(tls-termination)
- [x] IOPS・スループット・レイテンシ(performance-metrics)
- [x] よく使うポート番号(port-numbers)
- [x] JSONとYAMLの読み方(json-yaml)

# 残タスク(「AWSの基礎」カテゴリの用語ページ追加)※完了

最初に読む基礎知識を、用語の「AWSの基礎」カテゴリに追加する(別のセクションには分けない)。
- [x] 責任共有モデル(shared-responsibility)
- [x] デフォルトVPC(default-vpc)
- [x] ルートユーザーとアカウントの保護(root-user)
- [x] AWSの操作方法(コンソール・CLI・SDK・API)(access-methods)
- [x] タグ(tags)
- [x] 料金の基本(pricing-basics)
- [x] サポートプラン(support-plans)。Health Dashboard・Trusted Advisor・Shield などの旧プラン名も更新
- [x] SLAと可用性(sla-availability)
- [x] マネージドサービスとサーバーレス(managed-serverless)
- [x] AWS Well-Architected フレームワーク(well-architected)
- [x] コンプライアンスとAWS Artifact(compliance-artifact)
- [x] リージョンとAZのページに Local Zones・Wavelength・Outposts を追記

# 残タスク(構成演習)※完了

AWSアカウントを使わずに、要件を満たす構成を組み立てる演習(src/exercises/、book/js/sim.js)。
- [x] ルールの変更(CLAUDE.md に構成演習のページ構成と書き方を追加、JavaScriptの利用範囲に sim.js を追加)
- [x] ①穴埋め(構成)+②穴埋め(設定)の試作:各グループ1件ずつ5件(EC2のメモリ監視・Auto Scaling・定時の停止・Configの自動修復・VPCエンドポイント)
- [x] ビルド時の検査(正解が1つ、図の空欄と問いの対応、図に出す名前の幅)
- [x] 試作を使ってみて、問題の形式・画面を見直す(選択肢を横に並ぶボタンにし、解説は答え合わせのあとに問いの下へまとめて表示)
- [x] 残りの45件の運用シナリオに演習を追加する(各グループ10件、計50件)
- [x] ③自由構成(部品を図に置いて矢印でつなぎ、正解の構成と比べて判定する)。正解は build.py が2章の図から自動で作る
- [x] ヘッダーに構成演習とニュースを追加(スマホは2段で、ナビは横スクロール)

# 残タスク(SOA-C03に向けた加筆)

試験でよく問われるのに薄かったページを加筆する。
- [x] 優先度 高:DR戦略(dr-strategies)、AWS Backup、Route 53、Organizations、ECS
- [x] 優先度 中:CloudTrail、KMS、ElastiCache、Config、Trusted Advisor、Compute Optimizer、CDK

# 残タスク(薄いページ・つながり・新規サービス・内容の鮮度)

数回の棚卸しで見つかった課題への対応。
- [x] 薄いサービスページの加筆(2章・6章の拡充、図の追加、用語ページへの参照): Elastic Beanstalk・CodePipeline・CodeBuild・FSx・Global Accelerator・DataSync・AppSync・Athena・Macie・Secrets Manager
- [x] 用語ページへの参照がなかったサービスに、関連する用語へのリンクを追加(Aurora・EFS・EKS・ECR・Step Functions・Shield・Control Tower など、計約25ページ)
- [x] 試験範囲のサービスページを追加: AWS Budgets(budgets)・AWS Elastic Disaster Recovery(elastic-disaster-recovery)・AWS Resource Groups と Tag Editor(resource-groups)。S3 Glacier は S3 ページのストレージクラスの表で扱うため、別ページにはしない
- [x] 本文の小さな体裁の修正(箇条書きの中の不要な span の除去、分かれていた箇条書きの統合)
- [x] 数字の鮮度:ページのメタ情報に verified(確認日)を追加し、「内容の確認」として表示する。数字を確認したページに書く

# 残タスク(AWS共通と試験別の分類・AWS全資格の枠)

- [x] 分類を「AWS共通」(サービス・用語・運用シナリオ・ニュース・公式リンク)と「試験別」に分ける
- [x] AWS認定の全資格(12)の枠を作る。試験の情報(正式名称・試験コード・状態・公式ガイドの分野・配点・タスク)を src/exams/{試験ID}/exam.json に置き、学習範囲のページを自動で作る
- [x] DEA-C01 の問題集・学習ロードマップと参考書・学習範囲を試験別のフォルダへ移動し、旧URLを転送する
- [x] 試験の一覧(book/exams/)と試験ごとの入口(book/exams/{試験ID}/)を作り、トップページとヘッダーに入口を追加する
- [ ] 他の資格にも、学習ロードマップと参考書・問題集を順に作る(優先: SAA-C03・SOA-C03)
- [ ] サービスの大分類・中分類への分割(承認待ち)

# 残タスク(機能拡張バックログ)

2026-12-21 に挙げた機能案のうち、実装を決めたもの。上から順に進める。対応したら `[x]` にする。
各グループの終わりに公開する(CLAUDE.md の worktree 手順)。新しい機能を足したら CLAUDE.md の「フォルダ構成」「ルール」(JavaScript の利用範囲を含む)も更新する。

## A. 読みやすさ・使いやすさ(book/js/site.js・style.css が中心)
- [x] 本文の折りたたみ(章ごとに開閉、一括で開く/閉じる)
- [x] 「読む時間の目安」の表示(見出しの下)
- [x] 読書の進捗バー(ページ上部)と、前回の位置から再開
- [x] 初学者向け/上級者向けの表示切替(詳しい説明を出し分ける。本文側の印の付け方を決める)
- [x] 重要語のハイライトを使った復習モード(強調だけを表示)
- [x] 本文へのハイライトとマーカー(利用者が引く。localStorage に保存)
- [x] 選択した文章へのメモ(ページ単位の学習メモを文章単位に)
- [x] フォントの種類・行間・幅の設定、ディスレクシア向けフォント
- [x] 高コントラストテーマ、色覚多様性への配慮(図の色以外の区別)
- [x] 図の拡大表示・全画面表示、図の代替テキストの充実
- [x] 読み上げの強化(読み上げ位置のハイライト、章単位の再生、再生速度)
- [ ] スクリーンリーダー対応の確認と WAI-ARIA の整備
- [x] スワイプでの前後ページ移動(スマホ)
- [x] 片手操作向けの下部ナビゲーション(スマホ)
- [x] 多言語対応(英語版。試験が英語受験の人向けに用語の英語併記)(全文の英訳はせず、UIの日英切替と英語名の併記までを実施)
- [ ] 日本語と英語の用語切り替え表示(試験の英語表記に慣れるため)

## B. 問題集・学習分析(book/js/quiz.js が中心)
- [ ] 「2つ選択」「3つ選択」への完全対応(DEA 以外にも広げる。data-type・checks.py・採点)
- [ ] 分野別・サービス別・難易度別の出題(出題条件の選択画面)
- [ ] 問題ごとの色分け(無色・青・黄・赤。自信度のメモとして問題に付け、一覧で絞り込める。localStorage に保存)
- [ ] 苦手分野の自動分析(間違えた問題の分野別正答率、レーダーチャート。マイページに表示)
- [ ] 穴埋め形式・並べ替え形式・ドラッグ&ドロップ形式の問題
- [ ] 資格ごとの出題傾向と頻出サービスのランキング(試験ページに表示。根拠のデータの作り方を決める)

## C. 構成演習・シナリオ(book/js/sim.js・usecases)
- [ ] 構成演習の保存と再開(途中の状態を保存)
- [ ] 構成演習の部品を増やす(VPC・サブネット・ルートテーブルなど細かい部品)
- [ ] 運用シナリオを SOA 以外の資格向けにも増やす(SAA 向けの設計問題、DVA 向けの開発シナリオなど。分類の持ち方を先に決める)
- [ ] 障害対応のインシデント演習(アラートから復旧まで、分岐するシナリオ)
- [ ] コスト最適化の演習(請求書を読んで無駄を見つける)
- [ ] CLI・CloudShell のコマンド練習(模擬ターミナル)

## D. コンテンツの追加(src/)
- [ ] サービスの「似たもの比較」ページを増やす(SQS/SNS/EventBridge/Kinesis など。terms の「サービスの選び方」)
- [ ] 「このサービスを使わない場面(アンチパターン)」の節(サービスページの構成に足すか、CLAUDE.md で決める)
- [ ] 動画・解説動画へのリンク欄(公式 AWS Skill Builder・re:Invent。URL は実際に確認する)
- [ ] 未掲載サービスの追加(アイコン・links.json・SYNONYMS も足す):
  - [ ] Amazon Q
  - [ ] Amazon SageMaker
  - [x] Amazon Kinesis
  - [x] AWS Glue
  - [x] Amazon Redshift
  - [ ] Amazon EMR
  - [ ] AWS Lake Formation
  - [x] Amazon QuickSight
  - [x] Amazon OpenSearch Service
  - [x] Amazon Cognito
  - [x] Amazon API Gateway
  - [x] Amazon MSK
  - [x] AWS Transfer Family
  - [x] AWS Direct Connect(詳細)

## E. 品質管理・自動化(checks.py・tools/・CI)
- [x] 問題の品質チェック(正解の偏り・選択肢の長さの偏り・重複問題の検出。checks.py)
- [x] カバレッジ表(試験ガイドのスキル番号ごとに、問題・ページが何件あるか)
- [ ] 未カバーのスキル番号の一覧(DEA 以外にも広げる)(DEA-C01まで済み)
- [ ] リンク切れの定期チェック(公式リンク・外部 URL を CI で週次確認)
- [ ] 公式ドキュメントとの差分検出(料金・上限値の変更を検知して通知。verified の古いページの一覧も)
- [ ] CI(GitHub Actions)でのビルド・WARNING 確認・自動公開
- [ ] 検索精度の自動評価(tools/search_eval.js)を CI に組み込む
- [ ] ビジュアル回帰テスト(PC・スマホのスクリーンショット比較。tools/visual_check.py の拡張)
- [ ] アクセシビリティの自動検査(axe など)の CI 組み込み
- [ ] Lighthouse によるパフォーマンス・PWA の監視
- [x] Service Worker のキャッシュサイズの監視(今は約9.7MB。増加の警告)
- [x] ビルドの高速化(差分ビルド)
- [x] worktree 運用の自動化(競合の事前検知。tools/wt-*.sh)
- [ ] ニュース自動追加の失敗通知と、重複・誤情報のチェック

## F. 外部サービスが要るもの(方針を決めてから着手)
外部のサーバーや計測サービスが要る。静的サイトのままでよいか、利用者のデータを集めてよいかを決めてから進める。
- [ ] アクセス解析(プライバシー重視・Cookie なしの計測。どのページが読まれているか)
- [ ] 問題の正答率統計から、難しすぎる・易しすぎる問題を見つける(匿名集計がある場合。集計の仕組みが前提)
