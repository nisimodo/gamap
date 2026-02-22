# Gamap - 最終チェックリスト & デプロイガイド

## ✅ 実装確認チェック

### バックエンド
- [x] Django プロジェクト構造
- [x] CustomUser モデル実装
- [x] Pin モデル実装
- [x] CabinetInfo モデル実装
- [x] Comment モデル実装
- [x] 管理画面設定 (admin.py)
- [x] 全ビュー関数実装
- [x] API エンドポイント設定
- [x] URL ルーティング設定
- [x] CSRF 保護設定
- [x] セッション認証設定

### フロントエンド
- [x] HTML テンプレート (6 枚)
  - base.html
  - map.html (地図ページ)
  - login.html
  - register.html
  - profile.html
  - advanced_search.html
- [x] CSS スタイルシート (1100+ 行)
  - ヘッダー
  - 地図・サイドバー
  - フォーム・ボタン
  - レスポンシブデザイン
- [x] JavaScript ファイル (900+ 行)
  - common.js (ユーティリティ)
  - map.js (地図機能)
  - advanced-search.js (検索機能)

### 機能チェック
- [x] ユーザー登録・ログイン・ログアウト
- [x] 地図表示と操作
- [x] ピン作成・表示
- [x] 筐体情報入力
  - [x] 建物名
  - [x] 筐体名（新規追加対応）
  - [x] 料金（6 段階）
  - [x] 曲数（10 段階）
  - [x] 都道府県（47 + その他）
  - [x] 備考（複数コメント対応）
- [x] URL に座標・ズーム・ピンID を反映
- [x] ピン共有機能
- [x] リアルタイム検索
- [x] 詳細検索（AND/OR 対応）
- [x] プロフィール表示
- [x] 現在地取得

### データベース
- [x] SQLite3 初期化
- [x] マイグレーション実行
- [x] テーブル作成確認

### ドキュメント
- [x] README.md
- [x] DEVELOPMENT.md
- [x] USER_GUIDE.md
- [x] IMPLEMENTATION_SUMMARY.md
- [x] requirements.txt
- [x] テストケース (tests.py)

## 🚀 デプロイ前チェック

### セキュリティ
- [ ] `DEBUG = False` に変更（本番環境）
- [ ] `SECRET_KEY` を変更
- [ ] `ALLOWED_HOSTS` に本番ドメイン追加
- [ ] HTTPS 設定（本番環境）
- [ ] CORS 設定（必要に応じて）

### パフォーマンス
- [ ] `STATIC_URL` を CDN に変更（推奨）
- [ ] データベースを PostgreSQL に変更（推奨）
- [ ] キャッシング設定（Redis など）
- [ ] Gunicorn で WSGI サーバー起動

### 本番サーバー設定
```bash
# WSGI サーバー起動（Gunicorn を使用）
gunicorn gamapproject.wsgi:application --bind 0.0.0.0:8000

# または Nginx + Gunicorn
# Nginx リバースプロキシ設定
```

## 📦 デプロイ手順

### 1. 環境セットアップ
```bash
# 本番サーバーへのデプロイ
git clone <repository>
cd Gamap
pip install -r requirements.txt
```

### 2. データベース準備
```bash
python manage.py migrate
python manage.py createsuperuser
```

### 3. 静的ファイル収集
```bash
python manage.py collectstatic --noinput
```

### 4. WSGI サーバー起動
```bash
gunicorn gamapproject.wsgi:application
```

### 5. Nginx 設定例
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /static/ {
        alias /path/to/Gamap/staticfiles/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 🧪 テスト実行

```bash
# すべてのテスト実行
python manage.py test gamap

# 特定のテストクラスを実行
python manage.py test gamap.tests.AuthenticationTestCase

# カバレッジ確認（coverage 必要）
coverage run --source='gamap' manage.py test gamap
coverage report
```

## 📊 開発中の便利コマンド

```bash
# 開発サーバー起動
python manage.py runserver

# マイグレーション作成
python manage.py makemigrations

# マイグレーション実行
python manage.py migrate

# 管理画面アクセス
# http://localhost:8000/admin/

# シェル
python manage.py shell

# スタティックファイル収集
python manage.py collectstatic

# キャッシュクリア
python manage.py clear_cache

# データベースリセット
python manage.py flush

# ユーザー全削除
python manage.py shell
>>> from gamap.models import CustomUser
>>> CustomUser.objects.all().delete()
```

## 🔍 トラブルシューティング

### Port が既に使用されている
```bash
lsof -i :8000
kill -9 <PID>

# 別ポートで起動
python manage.py runserver 0.0.0.0:8001
```

### 静的ファイルが読み込まれない
```bash
# CSS/JS キャッシュクリア
python manage.py collectstatic --clear --noinput

# ブラウザキャッシュクリア
# Ctrl+Shift+Delete (Windows) または Cmd+Shift+Delete (Mac)
```

### マイグレーションエラー
```bash
# マイグレーション状態確認
python manage.py showmigrations

# 特定のマイグレーションにロールバック
python manage.py migrate gamap 0001
```

### データベースエラー
```bash
# データベース再初期化
rm db.sqlite3
python manage.py migrate
python manage.py createsuperuser
```

## 📈 パフォーマンス最適化

### クエリ最適化
```python
# prefetch_related で N+1 問題を解決
pins = Pin.objects.all().prefetch_related('cabinet_infos')

# select_related で外部キー遅延ロードを解決
cabinet_info = CabinetInfo.objects.select_related('pin', 'created_by')
```

### キャッシング戦略
```python
# ビューレベルキャッシング
from django.views.decorators.cache import cache_page

@cache_page(60 * 5)  # 5 分キャッシュ
def get_pins_api(request):
    pass
```

### ページネーション
```python
from django.core.paginator import Paginator

results = CabinetInfo.objects.all()
paginator = Paginator(results, 20)  # 1 ページ 20 件
page = paginator.get_page(1)
```

## 🎯 今後の実装予定

### Phase 2
- [ ] 画像アップロード機能
- [ ] ユーザープロフィール画像
- [ ] ピンの画像ギャラリー

### Phase 3
- [ ] ユーザー評価・レビューシステム
- [ ] お気に入り/ブックマーク機能
- [ ] フォロー/フォロワーシステム

### Phase 4
- [ ] リアルタイム通知（WebSocket）
- [ ] チャット機能
- [ ] API ドキュメント (Swagger)

### Phase 5
- [ ] モバイルアプリ化（React Native）
- [ ] 多言語対応
- [ ] AI による推奨機能

## 📞 サポート

問題が発生した場合：

1. **ドキュメント確認**
   - README.md - プロジェクト概要
   - DEVELOPMENT.md - 開発ガイド
   - USER_GUIDE.md - ユーザーガイド

2. **ログ確認**
   - Django コンソール出力
   - ブラウザ開発者ツール (F12)
   - データベースログ

3. **問題報告**
   - Issue で詳細を報告
   - スクリーンショット添付
   - 再現手順を記載

## 📄 ライセンス

MIT License

---

**最終更新**: 2026年2月4日
**バージョン**: 1.0.0
**ステータス**: 本番環境へのデプロイ可能
