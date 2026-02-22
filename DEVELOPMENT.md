# Gamap 開発ガイド

## 初期セットアップ

### 1. スーパーユーザー（管理者）の作成

```bash
python manage.py createsuperuser
```

対話的に以下を入力：
- Username: admin
- Password: (好きなパスワード)

### 2. 管理画面へのアクセス

サーバーが起動している状態で：
```
http://localhost:8000/admin/
```

管理画面では以下が可能：
- CustomUser の管理
- Pin の管理
- CabinetInfo の管理
- Comment の管理

## テストデータ作成

管理画面またはアプリケーション上から以下をテスト：

### テスト手順

1. **ユーザー作成**
   - `/register/` で新規ユーザーを登録
   - または `createsuperuser` コマンドで管理者ユーザーを作成

2. **ピン作成**
   - 地図ページ (`/`) にアクセス
   - 地図上の任意の場所をクリック
   - サイドバーから建物情報を入力
   - 「情報を投稿」ボタンをクリック

3. **検索テスト**
   - 地図上の検索バーで建物名・筐体名で検索
   - 詳細検索ページ (`/advanced-search/`) で複数条件検索

4. **プロフィール確認**
   - ログイン状態でプロフィールページへ
   - 自分が投稿した情報一覧を確認

## 開発サーバーのログ

開発中のエラーは以下で確認可能：
```bash
tail -f /Users/nm/vantan/Gamap/runserver.log
```

## カスタマイズ

### 新しい筐体タイプの追加

`gamap/models.py` の `CABINET_TYPES` リストを編集：

```python
CABINET_TYPES = [
    ('bemani', 'BEMANI筐体'),
    # 新しいタイプを追加
    ('new_type', '新しい筐体'),
]
```

その後、マイグレーション実行：
```bash
python manage.py makemigrations
python manage.py migrate
```

### CSS のカスタマイズ

`static/css/style.css` を直接編集してから、以下でリロード：
```bash
python manage.py collectstatic --noinput
```

## トラブルシューティング

### Port 8000 が既に使用されている場合

```bash
# プロセス確認
lsof -i :8000

# 別のポートで起動
python manage.py runserver 0.0.0.0:8001
```

### データベースのリセット

```bash
# 全てのマイグレーションを戻す
python manage.py migrate gamap zero

# データベースを削除
rm db.sqlite3

# 再度マイグレーション
python manage.py migrate
```

### キャッシュのクリア

```bash
python manage.py clear_cache
```

## デプロイ準備

本番環境への デプロイ時は以下を確認：

1. `settings.py` で `DEBUG = False` に変更
2. `ALLOWED_HOSTS` に本番ドメインを追加
3. `SECRET_KEY` を変更
4. スタティックファイルを収集：
   ```bash
   python manage.py collectstatic
   ```

## パフォーマンス最適化

### データベースインデックス

既に以下が設定されています：
- Pin: latitude, longitude インデックス
- CabinetInfo: pin, cabinet_type インデックス

### クエリ最適化

`views.py` で以下を使用：
```python
pins = Pin.objects.all().prefetch_related('cabinet_infos')
```

## セキュリティ

- CSRF 保護: 全ての POST リクエストに CSRF トークンが必要
- ユーザー認証: ログイン状態でのみ投稿・編集可能
- 認可チェック: 自分が投稿したピンのみ編集・削除可能
