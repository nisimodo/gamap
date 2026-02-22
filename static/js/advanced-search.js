// グローバル変数で検索結果とユーザー位置を保持
let currentResults = [];
let userLocation = null;

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('search-btn').addEventListener('click', performSearch);

    // Enter キーで検索
    document.querySelectorAll('#search-building, #search-price, #search-song-count, #search-prefecture').forEach(el => {
        el.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                performSearch();
            }
        });
    });

    // 並び替えイベントリスナー
    document.getElementById('sort-select').addEventListener('change', (e) => {
        sortAndDisplayResults(e.target.value);
    });

    // 筐体タイプを読み込む
    loadCabinetTypes();

    // 筐体タイプを読み込む
    loadCabinetTypes();

    // ユーザーの現在位置を取得
    getUserLocation();

    // ページロード時に全ピンを表示
    loadAllPins();
});

// 筐体タイプを動的に読み込む
async function loadCabinetTypes() {
    try {
        const response = await fetch('/api/cabinet-types/');
        const data = await response.json();
        const cabinetCheckboxes = document.getElementById('cabinet-checkboxes');
        
        cabinetCheckboxes.innerHTML = '';
        data.cabinet_types.forEach(cabinetType => {
            const label = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.name = 'cabinet_type';
            input.value = cabinetType.value;
            label.appendChild(input);
            label.appendChild(document.createTextNode(` ${cabinetType.display}`));
            cabinetCheckboxes.appendChild(label);
        });
    } catch (error) {
        console.error('Cabinet types load error:', error);
    }
}

// 初期表示: 全ピンを読み込む
async function loadAllPins() {
    try {
        const response = await fetch('/api/advanced-search/');
        const data = await response.json();

        // 結果を保存
        currentResults = data.results;
        
        // 現在の並び順で表示
        const sortValue = document.getElementById('sort-select').value;
        sortAndDisplayResults(sortValue);
    } catch (error) {
        console.error('Initial load error:', error);
    }
}

async function performSearch() {
    const building = document.getElementById('search-building').value.trim();
    const price = document.getElementById('search-price').value.trim();
    const songCount = document.getElementById('search-song-count').value.trim();
    const prefecture = document.getElementById('search-prefecture').value.trim();
    
    const cabinetTypes = Array.from(
        document.querySelectorAll('input[name="cabinet_type"]:checked')
    ).map(el => el.value);
    
    const logic = document.querySelector('input[name="cabinet_logic"]:checked').value;

    // URLパラメータ作成
    const params = new URLSearchParams();
    if (building) params.append('building_name', building);
    if (price) params.append('price', price);
    if (songCount) params.append('song_count', songCount);
    if (prefecture) params.append('prefecture', prefecture);
    cabinetTypes.forEach(ct => params.append('cabinet_types', ct));
    params.append('cabinet_logic', logic);

    try {
        const response = await fetch(`/api/advanced-search/?${params.toString()}`);
        const data = await response.json();

        // 結果を保存
        currentResults = data.results;
        
        // 現在の並び順で表示
        const sortValue = document.getElementById('sort-select').value;
        sortAndDisplayResults(sortValue);
    } catch (error) {
        console.error('Search error:', error);
        alert('検索に失敗しました');
    }
}

function displayResults(results) {
    const resultsContainer = document.getElementById('search-results');

    if (results.length === 0) {
        resultsContainer.innerHTML = '<div class="text-center" style="padding: 40px;"><p>検索結果がありません</p></div>';
        return;
    }

    let html = '';
    results.forEach((result, resultIndex) => {
        let cabinets = result.cabinet_infos || [];

        if (cabinets.length === 0 && (result.cabinet_type_display || result.price || result.song_count)) {
            cabinets = [{
                cabinet_type_display: result.cabinet_type_display || '不明',
                price_display: result.price || '不明',
                song_count: result.song_count || 0,
                machine_count: result.machine_count || 0,
                prefecture_display: result.prefecture_display || 'その他',
            }];
        }
        const tabButtons = cabinets.map((ci, index) => {
            const activeClass = index === 0 ? 'active' : '';
            return `<button class="cabinet-tab-btn ${activeClass}" data-pin-index="${resultIndex}" data-index="${index}">${ci.cabinet_type_display}</button>`;
        }).join('');

        const tabPanels = cabinets.map((ci, index) => {
            const activeClass = index === 0 ? 'active' : '';
            const machineCountValue = typeof ci.machine_count === 'number' ? ci.machine_count : 0;
            const machineCountText = machineCountValue >= 10 ? '10台以上' : `${machineCountValue}台`;
            return `
                <div class="cabinet-tab ${activeClass}" data-pin-index="${resultIndex}" data-index="${index}">
                    <p><strong>筐体名:</strong> ${ci.cabinet_type_display}</p>
                    <p><strong>料金:</strong> ${ci.price_display}</p>
                    <p><strong>曲数:</strong> ${ci.song_count}曲</p>
                    <p><strong>台数:</strong> ${machineCountText}</p>
                    <p><strong>都道府県:</strong> ${ci.prefecture_display}</p>
                </div>
            `;
        }).join('');

        html += `
            <div class="result-card">
                <h3>${result.building_name || '(建物名なし)'}</h3>
                <p class="prefecture-label">${result.prefecture_display || 'その他'}</p>
                <div class="cabinet-tabs">
                    ${tabButtons || '<span class="no-cabinet">筐体情報なし</span>'}
                </div>
                <div class="cabinet-tab-content">
                    ${tabPanels || '<div class="cabinet-tab active">筐体情報がありません</div>'}
                </div>
                <div class="result-card-actions">
                    <a href="/?lat=${result.latitude}&lng=${result.longitude}&zoom=15&pin=${result.pin_id}">地図で確認</a>
                </div>
            </div>
        `;
    });

    resultsContainer.innerHTML = html;

    document.querySelectorAll('.cabinet-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const pinIndex = e.currentTarget.dataset.pinIndex;
            const index = e.currentTarget.dataset.index;

            document.querySelectorAll(`.cabinet-tab-btn[data-pin-index="${pinIndex}"]`).forEach(b => b.classList.remove('active'));
            document.querySelectorAll(`.cabinet-tab[data-pin-index="${pinIndex}"]`).forEach(tab => tab.classList.remove('active'));

            e.currentTarget.classList.add('active');
            const activeTab = document.querySelector(`.cabinet-tab[data-pin-index="${pinIndex}"][data-index="${index}"]`);
            if (activeTab) {
                activeTab.classList.add('active');
            }
        });
    });
}
// ユーザーの現在位置を取得
function getUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
            },
            (error) => {
                console.warn('位置情報の取得に失敗しました:', error);
                userLocation = null;
            }
        );
    }
}

// 2点間の距離を計算（Haversine formula）
function calculateDistance(lat1, lon1, lat2, lon2) {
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

// 並び替えと表示
function sortAndDisplayResults(sortType) {
    if (!currentResults || currentResults.length === 0) {
        return;
    }

    let sortedResults = [...currentResults];

    switch(sortType) {
        case 'distance':
            if (userLocation) {
                sortedResults.sort((a, b) => {
                    const distA = calculateDistance(
                        userLocation.lat, userLocation.lng,
                        a.latitude, a.longitude
                    );
                    const distB = calculateDistance(
                        userLocation.lat, userLocation.lng,
                        b.latitude, b.longitude
                    );
                    return distA - distB;
                });
            } else {
                // 位置情報がない場合は新しい順にフォールバック
                sortedResults.sort((a, b) => {
                    const dateA = new Date(a.created_at);
                    const dateB = new Date(b.created_at);
                    return dateB - dateA;
                });
                // ユーザーが明示的に距離順を選択した場合のみ警告
                if (document.getElementById('sort-select').value === 'distance') {
                    alert('現在地が取得できませんでした。新しい順で表示します。');
                    document.getElementById('sort-select').value = 'newest';
                }
            }
            break;
        
        case 'newest':
            sortedResults.sort((a, b) => {
                const dateA = new Date(a.created_at);
                const dateB = new Date(b.created_at);
                return dateB - dateA; // 新しい順
            });
            break;
        
        case 'oldest':
            sortedResults.sort((a, b) => {
                const dateA = new Date(a.created_at);
                const dateB = new Date(b.created_at);
                return dateA - dateB; // 古い順
            });
            break;
    }

    displayResults(sortedResults);
}