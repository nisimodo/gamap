// グローバル変数
let map;
let currentPin = null;
let currentMarker = null;  // 投稿中のピンのマーカー
let userLocation = null;
let currentLocationMarker = null;
let currentDetailPinLocation = null;
let currentRouteLayer = null;
let markers = new Map(); // ピンID -> マーカーの対応
let currentCommentPinId = null;
let commentOffset = 0;
const COMMENT_PAGE_SIZE = 5;

// 初期化
document.addEventListener('DOMContentLoaded', async () => {
    initializeMap();
    loadPins();
    loadCabinetTypes();
    setupEventListeners();
    getCurrentLocation();
    if (!window.location.search) {
        showSidebarEmptyMessage();
    }
    setTimeout(() => {
        if (map) {
            map.invalidateSize();
        }
    }, 0);
});

// イベントリスナーの初期化（将来拡張用）
function setupEventListeners() {
    // いまは個別に登録しているため空関数
}

// 地図初期化
function initializeMap() {
    // URL パラメータから初期位置を取得
    const lat = parseFloat(getURLParameter('lat')) || 35.6762;
    const lng = parseFloat(getURLParameter('lng')) || 139.6503;
    const zoom = parseInt(getURLParameter('zoom')) || 10;

    map = L.map('map', {
        zoomControl: false,  // Leaflet のデフォルトズームコントロールを無効化
        minZoom: 3,
        maxZoom: 15
    }).setView([lat, lng], zoom);

    // タイル層（Google Map 風）
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 15,
    }).addTo(map);

    // 地図移動・ズームイベント
    map.on('moveend', updateURLFromMap);
    map.on('zoomend', updateURLFromMap);

    // 地図クリック -> ピン作成
    map.on('click', handleMapClick);
}

// 地図状態を URL に反映
function updateURLFromMap() {
    const center = map.getCenter();
    const zoom = map.getZoom();
    const pinId = getURLParameter('pin');
    
    updateURL(center.lat, center.lng, zoom, pinId);
}

// 地図クリック時
async function handleMapClick(e) {
    if (!isUserAuthenticated()) {
        alert('ログインしてください');
        window.location.href = '/login/';
        return;
    }

    const { lat, lng } = e.latlng;

    // 既存の投稿中ピンがあれば削除
    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }

    try {
        // 新しいピンを作成
        const result = await apiRequest('/api/pin/create/', {
            method: 'POST',
            body: JSON.stringify({ latitude: lat, longitude: lng })
        });

        currentPin = result.pin_id;

        // クリック位置にマーカーを表示（新規ピンはオレンジ）
        const newPinIcon = L.icon({
            iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDMyIDQwIj48cGF0aCBkPSJNMTYgMEM5LjkgMCA0LjkgNSA0LjkgMTFjMCA3LjkgMTEuMSAyNiAxMS4xIDI2czExLjEtMTggMTEuMS0yNmMwLTYtNC45LTExLTExLTExeiIgZmlsbD0iI0YzOUMxMiIgc3Ryb2tlPSIjRkZGIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
            iconSize: [32, 40],
            iconAnchor: [16, 40],
            popupAnchor: [0, -40]
        });

        const marker = L.marker([lat, lng], { icon: newPinIcon })
            .addTo(map);
        
        currentMarker = marker;  // 投稿中のマーカーを記録
        markers.set(result.pin_id, marker);


        // フォーム表示
        showInputForm(result.pin_id, lat, lng);
    } catch (error) {
        alert('エラーが発生しました');
    }
}

// 入力フォーム表示
function showInputForm(pinId, lat, lng) {
    hideSidebarEmptyMessage();
    setSidebarFormDisabled(false);
    document.getElementById('input-form').style.display = 'block';
    document.getElementById('detail-section').classList.add('hidden');
    
    // URLからpinパラメータを削除
    const center = map.getCenter();
    const zoom = map.getZoom();
    updateURL(center.lat, center.lng, zoom);

    // フォームリセット
    document.getElementById('cabinet-form').reset();
    currentPin = pinId;
}

// ピン一覧を読み込み
async function loadPins() {
    try {
        const data = await apiRequest('/api/pins/');

        // 既存マーカーを削除
        markers.forEach(marker => map.removeLayer(marker));
        markers.clear();

        data.pins.forEach(pin => {
            addPinToMap(pin);
        });

        // URL にピンIDが含まれている場合、そのピンを表示
        const pinId = getURLParameter('pin');
        if (pinId) {
            showPinDetail(pinId);
        }
    } catch (error) {
        console.error('Error loading pins:', error);
    }
}

// 既存筐体タイプを読み込み
function loadCabinetTypes() {
    return loadCabinetTypesInternal(null);
}

// 除外する筐体を指定して筐体タイプを読み込み
function loadCabinetTypesForAdd(excludeCabinetTypes) {
    return loadCabinetTypesInternal(excludeCabinetTypes);
}

// 筐体タイプを読み込む（内部処理）
async function loadCabinetTypesInternal(excludeCabinetTypes) {
    try {
        const data = await apiRequest('/api/cabinet-types/');
        const selectElement = document.getElementById('cabinet-type');
        
        // 既存のオプションをクリア（最初の「筐体を選択」以外）
        while (selectElement.options.length > 1) {
            selectElement.remove(1);
        }
        
        // 既存筐体タイプを追加（除外対象があれば除外）
        data.cabinet_types.forEach(cabinet => {
            // 除外対象かチェック
            if (excludeCabinetTypes && excludeCabinetTypes.has(cabinet.value)) {
                return;
            }
            
            const option = document.createElement('option');
            option.value = cabinet.value;
            option.textContent = cabinet.display;
            selectElement.appendChild(option);
        });
        
        // 「+ 新しい筐体名を追加」オプションを追加（除外対象にはならない）
        const newOption = document.createElement('option');
        newOption.value = 'new';
        newOption.textContent = '+ 新しい筐体名を追加';
        selectElement.appendChild(newOption);
    } catch (error) {
        console.error('Error loading cabinet types:', error);
    }
}

// ピンを地図に追加
function addPinToMap(pin) {
    // 青色のマーカーアイコン
    const blueIcon = L.icon({
        iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDMyIDQwIj48cGF0aCBkPSJNMTYgMEM5LjkgMCA0LjkgNSA0LjkgMTFjMCA3LjkgMTEuMSAyNiAxMS4xIDI2czExLjEtMTggMTEuMS0yNmMwLTYtNC45LTExLTExLTExeiIgZmlsbD0iIzIxOTZGMyIgc3Ryb2tlPSIjRkZGIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40]
    });
    
    const marker = L.marker([pin.latitude, pin.longitude], {icon: blueIcon})
        .addTo(map)
        .on('click', () => showPinDetail(pin.id));

    markers.set(pin.id, marker);
}

// ピン詳細表示
async function showPinDetail(pinId) {
    try {
        const data = await apiRequest(`/api/pin/${pinId}/`);

        // 詳細セクション表示
        hideSidebarEmptyMessage();
        document.getElementById('input-form').style.display = 'none';
        document.getElementById('detail-section').classList.remove('hidden');
        const routeInfoEl = document.getElementById('route-info');
        routeInfoEl.classList.add('hidden');
        routeInfoEl.textContent = '';
        currentDetailPinLocation = {
            lat: data.latitude,
            lng: data.longitude
        };

        // 詳細コンテンツ作成
        let html = '';

        // 建物名と都道府県をタイトルとして表示
        if (data.building_name || data.prefecture) {
            html += '<div class="pin-title">';
            if (data.building_name) {
                html += `<h3>${escapeHtml(data.building_name)}</h3>`;
            }
            if (data.prefecture) {
                html += `<p class="prefecture-label">${data.prefecture}</p>`;
            }
            html += '</div>';
        }

        // 筐体情報をグループ化（同じ筐体名でまとめる）
        const cabinetGrouped = {};
        data.cabinet_infos.forEach((ci) => {
            const cabinetType = ci.cabinet_type_display;
            if (!cabinetGrouped[cabinetType]) {
                cabinetGrouped[cabinetType] = {
                    display_name: cabinetType,
                    prices: [],
                    song_counts: [],
                    machine_counts: [],
                    infos: [] // 個別の投稿情報を保持
                };
            }
            cabinetGrouped[cabinetType].prices.push(ci.price_display);
            cabinetGrouped[cabinetType].song_counts.push(`${ci.song_count}曲`);
            cabinetGrouped[cabinetType].machine_counts.push(`${ci.machine_count}台`);
            cabinetGrouped[cabinetType].infos.push(ci); // 個別情報を保存
        });

        // グループ化された筐体リストを配列に変換
        const groupedCabinets = Object.values(cabinetGrouped);

        // 筐体情報タブ
        if (groupedCabinets.length > 0) {
            html += '<div class="cabinet-tabs">';
            groupedCabinets.forEach((ci, index) => {
                html += `<button class="cabinet-tab-btn ${index === 0 ? 'active' : ''}" data-index="${index}">
                    ${ci.display_name}
                </button>`;
            });
            html += '</div>';
        }

        // 筐体詳細
        groupedCabinets.forEach((ci, index) => {
            // 重複を除去してカンマ区切りで表示
            const uniquePrices = [...new Set(ci.prices)].join(', ');
            const uniqueSongCounts = [...new Set(ci.song_counts)].join(', ');
            const uniqueMachineCounts = [...new Set(ci.machine_counts)].join(', ');

            html += `<div class="cabinet-tab ${index === 0 ? 'active' : ''}" data-index="${index}">
                <div class="cabinet-info-display">
                    <p><strong>筐体名:</strong> ${ci.display_name}</p>
                    <p><strong>料金:</strong> ${uniquePrices}</p>
                    <p><strong>曲数:</strong> ${uniqueSongCounts}</p>
                    <p><strong>台数:</strong> ${uniqueMachineCounts}</p>
                </div>

                <div class="detail-actions">
                    <button class="share-btn" onclick="sharePinUrl('${pinId}')">共有</button>`;

            // 各投稿者の編集ボタンを表示
            ci.infos.forEach((info) => {
                if (info.can_edit && isUserAuthenticated()) {
                    html += `<button class="edit-btn" onclick="editCabinetInfo('${info.id}')">編集</button>`;
                }
            });

            html += `</div>
            </div>`;
        });

        // 筐体情報を追加ボタン（ログインユーザーのみ）
        if (isUserAuthenticated()) {
            html += `<div class="detail-actions">
                <button class="add-cabinet-btn" onclick="addCabinetInfo('${pinId}')">筐体情報を追加</button>
            </div>`;
        }

        // コメント入力・表示欄
        html += `
        <div class="comment-section">
            <h4>コメント</h4>`;
        
        // コメント入力フォーム（ログインユーザーのみ）
        if (isUserAuthenticated()) {
            html += `
            <div class="comment-form">
                <textarea id="comment-input" rows="4" placeholder="コメントを入力"></textarea>
                <button id="comment-submit-btn" class="btn-primary">コメントを投稿</button>
            </div>`;
        }
        
        html += `
            <div id="comment-list" class="comment-list"></div>
            <button id="comment-load-more" class="btn-secondary">さらに読み込む</button>
        </div>`;

        document.getElementById('detail-content').innerHTML = html;

        // タブ切り替えイベント
        document.querySelectorAll('.cabinet-tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = e.target.dataset.index;
                document.querySelectorAll('.cabinet-tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.cabinet-tab').forEach(tab => tab.classList.remove('active'));
                e.target.classList.add('active');
                document.querySelector(`.cabinet-tab[data-index="${index}"]`).classList.add('active');
            });
        });

        setupComments(pinId);

        // 地図をピン位置に移動
        map.setView([data.latitude, data.longitude], map.getZoom());
        updateURL(data.latitude, data.longitude, map.getZoom(), pinId);

    } catch (error) {
        console.error('Error loading pin detail:', error);
    }
}

function setupComments(pinId) {
    currentCommentPinId = pinId;
    commentOffset = 0;

    const commentList = document.getElementById('comment-list');
    const loadMoreBtn = document.getElementById('comment-load-more');
    const submitBtn = document.getElementById('comment-submit-btn');
    const commentInput = document.getElementById('comment-input');

    if (!commentList || !loadMoreBtn || !submitBtn || !commentInput) {
        return;
    }

    commentList.innerHTML = '';
    loadMoreBtn.style.display = 'none';

    submitBtn.addEventListener('click', async () => {
        if (!isUserAuthenticated()) {
            alert('ログインしてください');
            window.location.href = '/login/';
            return;
        }

        const content = commentInput.value.trim();
        if (!content) {
            alert('コメントを入力してください');
            return;
        }

        submitBtn.disabled = true;
        try {
            await apiRequest(`/api/pin/${pinId}/comments/`, {
                method: 'POST',
                body: JSON.stringify({ content })
            });

            commentInput.value = '';
            await loadComments(true);
        } catch (error) {
            alert('コメントの投稿に失敗しました: ' + error.message);
        } finally {
            submitBtn.disabled = false;
        }
    });

    loadMoreBtn.addEventListener('click', async () => {
        await loadComments(false);
    });

    loadComments(true);
}

async function loadComments(reset) {
    if (!currentCommentPinId) {
        return;
    }

    const commentList = document.getElementById('comment-list');
    const loadMoreBtn = document.getElementById('comment-load-more');

    if (!commentList || !loadMoreBtn) {
        return;
    }

    if (reset) {
        commentOffset = 0;
        commentList.innerHTML = '';
    }

    try {
        const data = await apiRequest(`/api/pin/${currentCommentPinId}/comments/?offset=${commentOffset}&limit=${COMMENT_PAGE_SIZE}`);

        if (reset && data.comments.length === 0) {
            commentList.innerHTML = '<div class="comment-empty">まだコメントはありません</div>';
            loadMoreBtn.style.display = 'none';
            return;
        }

        data.comments.forEach(comment => {
            renderComment(commentList, comment);
        });

        commentOffset += data.comments.length;
        loadMoreBtn.style.display = data.has_more ? 'block' : 'none';
    } catch (error) {
        console.error('Error loading comments:', error);
    }
}

function renderComment(container, comment) {
    const emptyEl = container.querySelector('.comment-empty');
    if (emptyEl) {
        emptyEl.remove();
    }

    const item = document.createElement('div');
    item.className = 'comment-item';
    item.innerHTML = `
        <div class="comment-meta">
            <span class="comment-author">${escapeHtml(comment.created_by)}</span>
            <span class="comment-date">${formatDate(comment.created_at)}</span>
        </div>
        <div class="comment-body">${formatCommentContent(comment.content)}</div>
    `;
    container.appendChild(item);
}

function formatCommentContent(content) {
    return escapeHtml(content).replace(/\r?\n/g, '<br>');
}

// ピンを共有
function sharePinUrl(pinId) {
    const lat = getURLParameter('lat');
    const lng = getURLParameter('lng');
    const zoom = getURLParameter('zoom');
    const url = `${window.location.origin}/?lat=${lat}&lng=${lng}&zoom=${zoom}&pin=${pinId}`;
    
    navigator.clipboard.writeText(url).then(() => {
        alert('URL をコピーしました！');
    });
}

// フォーム送信ハンドラー（通常投稿用）
async function handleFormSubmit(e) {
    e.preventDefault();

    if (!currentPin) {
        alert('ピンを作成してください');
        return;
    }

    const cabinetType = document.getElementById('cabinet-type').value;
    const newCabinetType = document.getElementById('new-cabinet-name').value;

    if (!cabinetType) {
        showError('筐体を選択してください');
        return;
    }

    if (cabinetType === 'new' && !newCabinetType.trim()) {
        showError('新しい筐体名を入力してください');
        return;
    }

    try {
        const formData = {
            pin_id: currentPin,
            building_name: document.getElementById('building-name').value,
            cabinet_type: cabinetType === 'new' ? newCabinetType : cabinetType,
            price: document.getElementById('price').value,
            song_count: parseInt(document.getElementById('song-count').value),
            machine_count: parseInt(document.getElementById('machine-count').value),
            prefecture: document.getElementById('prefecture').value,
        };

        const result = await apiRequest('/api/cabinet-info/save/', {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        // ピンを再読み込み
        loadPins();
        
        // 投稿中のピン情報をクリア
        currentPin = null;
        currentMarker = null;
        
        // フォームリセット
        document.getElementById('cabinet-form').reset();
        document.getElementById('new-cabinet-input').classList.add('hidden');
        showSuccess('情報を投稿しました！');

    } catch (error) {
        showError('エラーが発生しました: ' + error.message);
    }
}

// フォーム送信
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('cabinet-form').addEventListener('submit', handleFormSubmit);

    // 筐体タイプ変更イベント
    document.getElementById('cabinet-type').addEventListener('change', (e) => {
        const newInput = document.getElementById('new-cabinet-input');
        if (e.target.value === 'new') {
            newInput.classList.remove('hidden');
        } else {
            newInput.classList.add('hidden');
        }
    });

    // 戻るボタン
    document.getElementById('back-to-input').addEventListener('click', () => {
        document.getElementById('detail-section').classList.add('hidden');
        document.getElementById('input-form').style.display = 'none';
        showSidebarEmptyMessage();
        const routeInfoEl = document.getElementById('route-info');
        routeInfoEl.classList.add('hidden');
        routeInfoEl.textContent = '';
        currentDetailPinLocation = null;
        if (currentRouteLayer) {
            map.removeLayer(currentRouteLayer);
            currentRouteLayer = null;
        }
        
        // URLからpinパラメータを削除
        const center = map.getCenter();
        const zoom = map.getZoom();
        updateURL(center.lat, center.lng, zoom);
        
        // フォーム送信ハンドラーを通常投稿用に復元
        const form = document.getElementById('cabinet-form');
        form.removeEventListener('submit', form.onsubmit);
        form.addEventListener('submit', handleFormSubmit);
        
        // フォーム表示をリセット
        document.querySelector('#input-form h2').textContent = '筐体情報を追加';
        document.querySelector('#cabinet-form button[type="submit"]').textContent = '情報を投稿';
        const editActions = document.getElementById('edit-actions');
        editActions.classList.add('hidden');
        
        // 建物名と都道府県フィールドを再表示
        const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
        const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
        buildingNameGroup.style.display = 'block';
        prefectureGroup.style.display = 'block';
        
        currentPin = null;
    });

    // 現在地からの直線距離ボタン
    document.getElementById('route-from-current').addEventListener('click', async () => {
        const routeInfoEl = document.getElementById('route-info');

        if (!currentDetailPinLocation) {
            alert('ピンを選択してください');
            return;
        }

        routeInfoEl.classList.remove('hidden');
        routeInfoEl.textContent = '距離を計算中...';

        try {
            const start = await ensureUserLocation();
            
            // 直線距離を計算（km単位）
            const distanceKm = calculateStraightDistance(
                start.lat, start.lng,
                currentDetailPinLocation.lat, currentDetailPinLocation.lng
            );
            const distanceMeters = distanceKm * 1000;

            // 直線を描画
            drawStraightLine(start, currentDetailPinLocation);

            routeInfoEl.innerHTML = `
                <div><strong>直線距離:</strong> ${formatDistance(distanceMeters)}</div>
                <div><strong>車（時速40km想定）:</strong> ${formatDurationFromDistance(distanceMeters, 40)}</div>
                <div><strong>徒歩（時速5km想定）:</strong> ${formatDurationFromDistance(distanceMeters, 5)}</div>
                <div style="font-size: 12px; color: #666; margin-top: 5px;">※直線距離のため、実際の移動距離とは異なります</div>
            `;
        } catch (error) {
            console.error('Distance calculation error:', error);
            routeInfoEl.textContent = '距離の計算に失敗しました';
        }
    });

    // キャンセルボタン
    document.getElementById('cancel-btn').addEventListener('click', () => {
        // フォーム表示をリセット
        document.getElementById('cabinet-form').reset();
        document.getElementById('new-cabinet-input').classList.add('hidden');
        document.querySelector('#input-form h2').textContent = '筐体情報を追加';
        document.querySelector('#cabinet-form button[type="submit"]').textContent = '情報を投稿';
        const editDeleteBtn = document.getElementById('edit-delete-btn');
        if (editDeleteBtn) {
            editDeleteBtn.style.display = 'none';
        }
        
        // 建物名と都道府県フィールドを再表示
        const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
        const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
        buildingNameGroup.style.display = 'block';
        prefectureGroup.style.display = 'block';
        
        // フォーム送信ハンドラーを通常投稿用に復元
        const form = document.getElementById('cabinet-form');
        form.removeEventListener('submit', form.onsubmit);
        form.addEventListener('submit', handleFormSubmit);
        
        // フォームを隠して空メッセージ表示
        document.getElementById('input-form').style.display = 'none';
        document.getElementById('detail-section').classList.add('hidden');
        showSidebarEmptyMessage();
        
        currentPin = null;
    });

    // ズームボタン
    document.getElementById('zoom-in').addEventListener('click', () => {
        map.zoomIn();
    });

    document.getElementById('zoom-out').addEventListener('click', () => {
        map.zoomOut();
    });

    // 現在地ボタン
    document.getElementById('current-location-btn').addEventListener('click', getCurrentLocation);

    // 検索
    setupSearch();

    // サイドバー開閉（モバイル）
    document.getElementById('sidebar-toggle-btn').addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('closed');
        if (map) {
            setTimeout(() => map.invalidateSize(), 0);
        }
    });
});

// 現在地取得
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };

                const pinId = getURLParameter('pin');
                const hasPinInUrl = !!pinId;

                if (!hasPinInUrl) {
                    // URLパラメータを一度削除してから現在地へフォーカス
                    window.history.replaceState({}, '', '/');
                    map.setView([userLocation.lat, userLocation.lng], 15);
                    updateURLFromMap();
                }

                updateCurrentLocationMarker();
            },
            (error) => {
                console.warn('位置情報の取得に失敗:', error);
            }
        );
    }
}

// 検索設定
function setupSearch() {
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');

    searchInput.addEventListener('input', async (e) => {
        const query = e.target.value.trim();

        if (!query) {
            searchResults.innerHTML = '';
            searchResults.classList.add('hidden');
            return;
        }

        try {
            // 現在地を取得してAPIに送信
            let params = `q=${encodeURIComponent(query)}`;
            if (userLocation) {
                params += `&lat=${userLocation.lat}&lng=${userLocation.lng}`;
            }
            
            const data = await apiRequest(`/api/search/?${params}`);

            let html = '';
            if (data.results.length === 0) {
                html = '<div class="search-result-item">該当なし</div>';
            } else {
                data.results.forEach(result => {
                    let distanceText = '';
                    if (result.distance !== undefined) {
                        if (result.distance < 1) {
                            distanceText = ` (${Math.round(result.distance * 1000)}m)`;
                        } else {
                            distanceText = ` (${result.distance.toFixed(1)}km)`;
                        }
                    }
                    
                    html += `<div class="search-result-item" onclick="showPinDetail('${result.pin_id}')">
                        <strong>${result.building_name || '(建物名なし)'}</strong>${distanceText}<br>
                        ${result.cabinet_type_display} - ${result.price}
                    </div>`;
                });
            }

            searchResults.innerHTML = html;
            searchResults.classList.remove('hidden');
        } catch (error) {
            console.error('Search error:', error);
        }
    });

    // フォーカスを外すと検索結果を隠す
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            searchResults.classList.add('hidden');
        }
    });
}

// 編集・削除（スタブ）
function editCabinetInfo(cabinetInfoId) {
    hideSidebarEmptyMessage();
    setSidebarFormDisabled(false);
    apiRequest(`/api/cabinet-info/${cabinetInfoId}/`, {
        method: 'GET'
    }).then(data => {
        // 編集中のピンIDと筐体情報IDをキャプチャ
        const editingPinId = data.pin_id;
        const editingCabinetInfoId = cabinetInfoId;
        const editingBuildingName = data.building_name;
        const editingPrefecture = data.prefecture;
        const editingCabinetType = data.cabinet_type;
        
        // 編集フォーム表示
        document.getElementById('input-form').style.display = 'block';
        document.getElementById('detail-section').classList.add('hidden');
        
        // URLからpinパラメータを削除
        const center = map.getCenter();
        const zoom = map.getZoom();
        updateURL(center.lat, center.lng, zoom);
        
        // 筐体タイプの選択肢を読み込み（編集中の筐体は除外しない）
        loadCabinetTypes().then(() => {
            // フォームにデータを入力
            document.getElementById('building-name').value = data.building_name || '';
            document.getElementById('cabinet-type').value = data.cabinet_type;
            document.getElementById('price').value = data.price;
            document.getElementById('song-count').value = data.song_count;
            document.getElementById('machine-count').value = data.machine_count;
            document.getElementById('prefecture').value = data.prefecture;

            // 編集時に新筐体入力フィールドを非表示にする
            const newCabinetInput = document.getElementById('new-cabinet-input');
            if (newCabinetInput) {
                newCabinetInput.classList.add('hidden');
            }
        });

        // 建物名と都道府県は編集時に非表示
        const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
        const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
        buildingNameGroup.style.display = 'none';
        prefectureGroup.style.display = 'none';
        
        // フォームのタイトルと送信ボタンを編集モード用に変更
        document.querySelector('#input-form h2').textContent = '筐体情報を編集';
        const submitBtn = document.querySelector('#cabinet-form button[type="submit"]');
        submitBtn.textContent = '編集を保存';

        // 編集時の削除ボタンを表示（フォーム下）
        const editActions = document.getElementById('edit-actions');
        const editDeleteBtn = document.getElementById('edit-delete-btn');
        editActions.classList.remove('hidden');
        editDeleteBtn.onclick = () => deleteCabinetInfo(editingCabinetInfoId);
        
        // フォーム送信時に編集APIを呼ぶように切り替え
        // 既存のイベントリスナーを削除するため、フォームをクローンして置き換える
        const form = document.getElementById('cabinet-form');
        const newForm = form.cloneNode(true);
        form.parentNode.replaceChild(newForm, form);
        
        // キャンセルボタンを再設定
            // フォーム置換後に削除ボタンのイベントリスナーを再度設定
            const newEditDeleteBtn = document.getElementById('edit-delete-btn');
            newEditDeleteBtn.onclick = () => deleteCabinetInfo(editingCabinetInfoId);
        
            setupCancelButton();
        
        newForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const cabinetType = document.getElementById('cabinet-type').value;
            const newCabinetType = document.getElementById('new-cabinet-name').value;

            if (!cabinetType) {
                showError('筐体を選択してください');
                return;
            }

            if (cabinetType === 'new' && !newCabinetType.trim()) {
                showError('新しい筐体名を入力してください');
                return;
            }

            try {
                const formData = {
                    cabinet_type: cabinetType === 'new' ? newCabinetType : cabinetType,
                    building_name: editingBuildingName,
                    price: document.getElementById('price').value,
                    song_count: document.getElementById('song-count').value,
                    machine_count: parseInt(document.getElementById('machine-count').value),
                    prefecture: editingPrefecture,
                };

                const result = await apiRequest(`/api/cabinet-info/${editingCabinetInfoId}/edit/`, {
                    method: 'POST',
                    body: JSON.stringify(formData)
                });

                showSuccess('編集を保存しました！');
                
                // 成功時は詳細表示に戻す
                await loadPins();
                showPinDetail(editingPinId);
                
                // フォームを復元
                resetFormToAddMode();
                
            } catch (error) {
                showError('編集に失敗しました: ' + error.message);
            }
        });
        
        currentPin = editingPinId;
    }).catch(error => {
        alert('編集情報の取得に失敗しました: ' + error.message);
    });
}

function deleteCabinetInfo(cabinetInfoId) {
    if (!confirm('削除してもよろしいですか？')) return;

    console.log('Deleting cabinet info ID:', cabinetInfoId);
    apiRequest(`/api/cabinet-info/${cabinetInfoId}/delete/`, {
        method: 'POST'
    }).then((data) => {
        console.log('Delete successful:', data);
        loadPins();
        document.getElementById('detail-section').classList.add('hidden');
        document.getElementById('input-form').style.display = 'none';
        showSidebarEmptyMessage();
        
        // URLからpinパラメータを削除
        const center = map.getCenter();
        const zoom = map.getZoom();
        updateURL(center.lat, center.lng, zoom);
    }).catch(error => {
        console.error('Delete error:', error);
        alert('削除に失敗しました: ' + error.message);
    });
}

function addCabinetInfo(pinId) {
    hideSidebarEmptyMessage();
    setSidebarFormDisabled(false);
    // フォーム表示
    document.getElementById('input-form').style.display = 'block';
    document.getElementById('detail-section').classList.add('hidden');

    // URLからpinパラメータを削除
    const center = map.getCenter();
    const zoom = map.getZoom();
    updateURL(center.lat, center.lng, zoom);

    // 既投稿の筐体を取得して除外
    apiRequest(`/api/pin/${pinId}/`).then(pinData => {
        const existingCabinetTypes = new Set(
            pinData.cabinet_infos.map(ci => ci.cabinet_type)
        );

        // 筐体タイプの選択肢を再読み込みして、既投稿のものを除外
        loadCabinetTypesForAdd(existingCabinetTypes);
    }).catch(error => {
        console.error('Error loading pin data:', error);
        // エラー時は通常の筐体読み込み
        loadCabinetTypes();
    });

    // 建物名と都道府県は既存ピン追加時に非表示
    const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
    const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
    if (buildingNameGroup) buildingNameGroup.style.display = 'none';
    if (prefectureGroup) prefectureGroup.style.display = 'none';

    // フォームのタイトルを変更
    document.querySelector('#input-form h2').textContent = '筐体情報を追加';
    const submitBtn = document.querySelector('#cabinet-form button[type="submit"]');
    submitBtn.textContent = '筐体情報を追加';

    // フォーム送信時に追加APIを呼ぶように切り替え
    const form = document.getElementById('cabinet-form');
    form.removeEventListener('submit', handleFormSubmit);

    const addHandler = async (e) => {
        e.preventDefault();

        const cabinetType = document.getElementById('cabinet-type').value;
        const newCabinetType = document.getElementById('new-cabinet-name').value;

        if (!cabinetType) {
            showError('筐体を選択してください');
            return;
        }

        if (cabinetType === 'new' && !newCabinetType.trim()) {
            showError('新しい筐体名を入力してください');
            return;
        }

        try {
            const commentsInput = document.getElementById('comments');
            const commentsText = commentsInput ? commentsInput.value.trim() : '';
            const comments = commentsText ? commentsText.split('\n').map(c => c.trim()).filter(c => c) : [];

            const formData = {
                pin_id: pinId,
                cabinet_type: cabinetType === 'new' ? newCabinetType : cabinetType,
                building_name: '',  // 既存ピンなので建物名は空
                price: document.getElementById('price').value,
                song_count: document.getElementById('song-count').value,
                machine_count: parseInt(document.getElementById('machine-count').value),
                prefecture: '',  // 既存ピンなので都道府県は空
                comments: comments
            };

            await apiRequest('/api/cabinet-info/save/', {
                method: 'POST',
                body: JSON.stringify(formData)
            });

            showSuccess('筐体情報を追加しました！');

            // ピンを再読み込み
            loadPins().then(() => {
                showPinDetail(pinId);
            });

            // フォームハンドラーを復元
            form.removeEventListener('submit', addHandler);
            form.addEventListener('submit', handleFormSubmit);

            // フォーム表示をリセット
            document.querySelector('#input-form h2').textContent = '筐体情報を追加';
            submitBtn.textContent = '情報を投稿';
            if (buildingNameGroup) buildingNameGroup.style.display = 'block';
            if (prefectureGroup) prefectureGroup.style.display = 'block';
            currentPin = null;
        } catch (error) {
            showError('筐体情報の追加に失敗しました: ' + error.message);
        }
    };

    form.addEventListener('submit', addHandler);
    currentPin = pinId;
}

function updateCurrentLocationMarker() {
    if (!userLocation || !map) {
        return;
    }

    // 既存の現在地マーカーを削除
    if (currentLocationMarker) {
        map.removeLayer(currentLocationMarker);
        currentLocationMarker = null;
    }

    // 現在地マーカーを追加（青い丸に「現」と表示）
    const currentLocationIcon = L.divIcon({
        html: '<div style="background-color: #2196F3; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 18px; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);">現</div>',
        className: 'current-location-icon',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20]
    });

    currentLocationMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: currentLocationIcon
    }).addTo(map);

    currentLocationMarker.on('click', () => {
        map.setView([userLocation.lat, userLocation.lng], map.getZoom(), { animate: true });
        handleMapClick({ latlng: { lat: userLocation.lat, lng: userLocation.lng } });
    });
}

function ensureUserLocation() {
    return new Promise((resolve, reject) => {
        if (userLocation) {
            resolve(userLocation);
            return;
        }

        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };

                if (!getURLParameter('pin')) {
                    map.setView([userLocation.lat, userLocation.lng], 15);
                    updateURLFromMap();
                }

                updateCurrentLocationMarker();
                resolve(userLocation);
            },
            (error) => reject(error)
        );
    });
}

// Haversine公式で2点間の直線距離を計算（km単位）
function calculateStraightDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // 地球の半径（km）
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function drawStraightLine(start, end) {
    if (!map) {
        return;
    }

    if (currentRouteLayer) {
        map.removeLayer(currentRouteLayer);
        currentRouteLayer = null;
    }

    currentRouteLayer = L.polyline(
        [[start.lat, start.lng], [end.lat, end.lng]],
        {
            color: '#2c3e50',
            weight: 4,
            opacity: 0.8,
            dashArray: '10, 10'
        }
    ).addTo(map);

    try {
        map.fitBounds(currentRouteLayer.getBounds(), { padding: [20, 20] });
    } catch (e) {
        // no-op
    }
}

function formatDistance(meters) {
    if (meters >= 1000) {
        return `${(meters / 1000).toFixed(1)}km`;
    }
    return `${Math.round(meters)}m`;
}

function formatDuration(seconds) {
    const minutes = Math.round(seconds / 60);
    if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const rest = minutes % 60;
        return `${hours}時間${rest}分`;
    }
    return `${minutes}分`;
}

function formatDurationFromDistance(distanceMeters, speedKmH) {
    if (!speedKmH || speedKmH <= 0) {
        return '-';
    }
    const hours = (distanceMeters / 1000) / speedKmH;
    const totalMinutes = Math.max(1, Math.round(hours * 60));
    if (totalMinutes >= 60) {
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        return `${h}時間${m}分`;
    }
    return `${totalMinutes}分`;
}

// ヘルパー関数
function setupCancelButton() {
    // キャンセルボタンのイベントリスナーを設定
    const cancelBtn = document.getElementById('cancel-btn');
    if (cancelBtn) {
        // 既存のイベントリスナーを削除するため、クローンで置き換え
        const newCancelBtn = cancelBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        
        newCancelBtn.addEventListener('click', () => {
            // フォーム表示をリセット
            document.getElementById('cabinet-form').reset();
            document.getElementById('new-cabinet-input').classList.add('hidden');
            document.querySelector('#input-form h2').textContent = '筐体情報を追加';
            document.querySelector('#cabinet-form button[type="submit"]').textContent = '情報を投稿';
            
            // 編集削除ボタンを非表示
            const editActions = document.getElementById('edit-actions');
            editActions.classList.add('hidden');
            
            // 建物名と都道府県フィールドを再表示
            const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
            const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
            if (buildingNameGroup) buildingNameGroup.style.display = 'block';
            if (prefectureGroup) prefectureGroup.style.display = 'block';
            
            // ピン詳細表示に戻す（currentPin が設定されている場合）
            if (currentPin) {
                document.getElementById('input-form').style.display = 'none';
                document.getElementById('detail-section').classList.remove('hidden');
            } else {
                // 新規投稿の場合はフォームを隠す
                document.getElementById('input-form').style.display = 'none';
            }
            
            currentPin = null;
        });
    }
}

function resetFormToAddMode() {
    // フォームを通常モードに戻す
    document.querySelector('#input-form h2').textContent = '筐体情報を追加';
    const submitBtn = document.querySelector('#cabinet-form button[type="submit"]');
    submitBtn.textContent = '情報を投稿';
    
    // 編集削除ボタンを非表示
    const editActions = document.getElementById('edit-actions');
    editActions.classList.add('hidden');
    
    // 建物名と都道府県を表示に戻す
    const buildingNameGroup = document.querySelector('label[for="building-name"]').closest('.form-group');
    const prefectureGroup = document.querySelector('label[for="prefecture"]').closest('.form-group');
    if (buildingNameGroup) buildingNameGroup.style.display = '';
    if (prefectureGroup) prefectureGroup.style.display = '';
    
    // フォームをリセット
    document.getElementById('cabinet-form').reset();
    document.getElementById('new-cabinet-input').classList.add('hidden');
    
    // イベントリスナーをリセット（フォームをクローン）
    const form = document.getElementById('cabinet-form');
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);
    newForm.addEventListener('submit', handleFormSubmit);
    
    // キャンセルボタンを再設定
    setupCancelButton();
    
    currentPin = null;
}

function setSidebarFormDisabled(isDisabled) {
    const form = document.getElementById('cabinet-form');
    if (!form) {
        return;
    }

    form.querySelectorAll('input, select, textarea, button').forEach(el => {
        el.disabled = isDisabled;
    });
}

function showSidebarEmptyMessage() {
    const messageEl = document.getElementById('sidebar-empty-message');
    if (messageEl) {
        messageEl.classList.remove('hidden');
    }
    document.getElementById('input-form').style.display = 'none';
    document.getElementById('detail-section').classList.add('hidden');
    setSidebarFormDisabled(true);
}

function hideSidebarEmptyMessage() {
    const messageEl = document.getElementById('sidebar-empty-message');
    if (messageEl) {
        messageEl.classList.add('hidden');
    }
    setSidebarFormDisabled(false);
}

function showError(message) {
    const errorEl = document.getElementById('form-error');
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
}

function showSuccess(message) {
    alert(message);
}

function isUserAuthenticated() {
    return document.querySelector('[data-user]') !== null || 
           !!document.querySelector('.nav-btn.logout-btn');
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}
