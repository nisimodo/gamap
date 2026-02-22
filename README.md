# Gamap - ゲームセンター地図

日本全国のゲームセンターの筐体情報を共有できるマップアプリケーション。ユーザーが訪問したゲームセンターに筐体情報を投稿し、他のユーザーと情報共有できます。

## 技術スタック

- **バックエンド**: Python Django 4.2.27
- **フロントエンド**: Vanilla JavaScript, HTML5, CSS3
- **地図**: Leaflet.js
- **データベース**: SQLite3
- **サーバー**: Django 内蔵開発サーバー

## プロジェクト構造

```
Gamap/
├── gamapproject/          # プロジェクト設定
│   ├── settings.py       # Django 設定
│   ├── urls.py           # メイン URL ルーティング
│   └── wsgi.py           # WSGI 設定
├── gamap/                 # メインアプリケーション
│   ├── models.py         # データベースモデル
│   ├── views.py          # ビュー関数
│   ├── urls.py           # アプリ URL ルーティング
│   ├── admin.py          # Django 管理画面設定
│   ├── templates/        # HTML テンプレート
│   │   ├── base.html     # ベーステンプレート
│   │   └── gamap/        # アプリテンプレート
│   │       ├── map.html
│   │       ├── login.html
│   │       ├── register.html
│   │       ├── profile.html
│   │       └── advanced_search.html
│   └── migrations/       # データベースマイグレーション
├── static/               # 静的ファイル
│   ├── css/
│   │   └── style.css     # メイン CSS
│   └── js/
│       ├── common.js     # 共通 JavaScript
│       ├── map.js        # 地図機能
│       └── advanced-search.js  # 詳細検索
├── db.sqlite3            # SQLite データベース
├── manage.py             # Django 管理コマンド
└── README.md             # このファイル
```

## インストール手順

### 前提条件
- Python 3.9+
- pip

### セットアップ

1. **リポジトリをクローン**
```bash
cd /Users/nm/vantan/Gamap
```

2. **Django 依存関係の確認**
```bash
pip install django
```

3. **データベースマイグレーション実行済み**
```bash
python manage.py migrate
```

4. **開発サーバー起動**
```bash
python manage.py runserver 0.0.0.0:8000
```

5. **ブラウザアクセス**
```
http://localhost:8000
```

## 主要機能

### 1. 地図ページ
- **Leaflet ベースの地図表示** - Google Map 風のスタイル
- **座標・ズームの URL 反映** - URL をコピーして共有可能
- **ピンシステム** - 地図クリックでピン作成
- **筐体情報入力** - サイドバーから建物名、筐体名、料金、曲数、都道府県、備考を入力
- **ピン詳細表示** - ピンクリックで情報表示、複数筐体はタブ表示
- **検索機能** - リアルタイム検索で建物名・筐体名検索
- **現在地取得** - GPS で現在地を地図中心に移動

### 2. 認証
- **カスタムユーザー認証** - ユーザー名とパスワードのみ
- **ユーザー登録** - 新規アカウント作成
- **ログイン・ログアウト** - セッション管理

### 3. プロフィールページ
- **投稿情報一覧** - 自分が投稿したピンを全て表示
- **ピン詳細** - 各ピンの筐体情報を一覧表示

### 4. 詳細検索ページ
- **フィルタリング** - 建物名、料金、曲数、都道府県で絞り込み
- **複数筐体検索** - チェックボックスで複数筐体選択
- **AND/OR 検索** - 筐体選択時に AND/OR 切り替え
- **結果表示** - 地図へのリンク付きで結果表示

## API エンドポイント

### ページ
- `GET /` - 地図ページ
- `GET /login/` - ログインページ
- `GET /register/` - 登録ページ
- `GET /logout/` - ログアウト
- `GET /profile/` - プロフィールページ
- `GET /advanced-search/` - 詳細検索ページ

### API
- `GET /api/pins/` - ピン一覧取得
- `POST /api/pin/create/` - ピン作成
- `GET /api/pin/<pin_id>/` - ピン詳細取得
- `POST /api/cabinet-info/save/` - 筐体情報保存
- `POST /api/cabinet-info/<id>/update/` - 筐体情報更新
- `POST /api/cabinet-info/<id>/delete/` - 筐体情報削除
- `GET /api/search/` - ピン検索
- `GET /api/advanced-search/` - 詳細検索

## データモデル

### CustomUser
- UUID primary key
- username (unique)
- password (hashed)
- is_active, is_admin
- created_at

### Pin
- UUID primary key
- latitude, longitude
- created_by (FK to CustomUser)
- created_at, updated_at

### CabinetInfo
- UUID primary key
- pin (FK)
- building_name (optional)
- cabinet_type (choices)
- price (choices)
- song_count (choices)
- prefecture (choices)
- created_by (FK to CustomUser)
- created_at, updated_at

### Comment
- UUID primary key
- cabinet_info (FK)
- content (text)
- created_by (FK to CustomUser)
- created_at

## 筐体タイプ

- BEMANI筐体
- 太鼓の達人
- maimai
- CHUNITHM
- SOUND VOLTEX
- Dance Dance Revolution
- pop'n music
- その他

## 料金オプション

- 100円
- 200円
- 300円
- 400円
- 500円以上
- フリー

## 都道府県

日本全国 47 都道府県 + その他

## レスポンシブデザイン

- **PC**: サイドバーは右側に固定表示
- **タブレット**: サイドバー開閉機能付き
- **スマートフォン**: サイドバーを下半分に表示、開閉ボタン付き

## 開発メモ

### 追加予定の機能
- [ ] 編集機能の完全実装
- [ ] 画像アップロード
- [ ] レーティング機能
- [ ] ユーザーフォロー機能
- [ ] ダークモード

### 既知の問題
- None

## ライセンス

MIT License

## サポート

質問や問題がある場合は Issue を作成してください。
# gamap
