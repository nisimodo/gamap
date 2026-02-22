from django.shortcuts import render, redirect
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from django.db.models import Q, Count
import json
import uuid
import math
from .models import CustomUser, Pin, CabinetInfo, PinComment, PREFECTURE_CHOICES


# 認証ビュー
def login_view(request):
    if request.method == 'POST':
        data = json.loads(request.body)
        username = data.get('username')
        password = data.get('password')
        
        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            return JsonResponse({'success': True})
        else:
            return JsonResponse({'success': False, 'error': 'Invalid credentials'}, status=401)
    
    return render(request, 'gamap/login.html')


def register_view(request):
    if request.method == 'POST':
        data = json.loads(request.body)
        username = data.get('username')
        password = data.get('password')
        
        if CustomUser.objects.filter(username=username).exists():
            return JsonResponse({'success': False, 'error': 'Username already exists'}, status=400)
        
        user = CustomUser.objects.create_user(username=username, password=password)
        login(request, user)
        return JsonResponse({'success': True})
    
    return render(request, 'gamap/register.html')


def logout_view(request):
    logout(request)
    return redirect('map')


# メインページビュー
def map_view(request):
    context = {
        'user': request.user,
    }
    return render(request, 'gamap/map.html', context)


@login_required
def profile_view(request):
    user = request.user
    pins = user.pins.all()
    
    context = {
        'user': user,
        'pins': pins,
    }
    return render(request, 'gamap/profile.html', context)


def advanced_search_view(request):
    return render(request, 'gamap/advanced_search.html')


# API ビュー
@csrf_exempt
@require_http_methods(["GET"])
def get_pins_api(request):
    """Map上に表示するピン一覧を取得"""
    pins = Pin.objects.all().prefetch_related('cabinet_infos')
    
    data = []
    for pin in pins:
        cabinet_summaries = {}
        for ci in pin.cabinet_infos.all():
            cabinet_type = ci.get_cabinet_type_display()
            if cabinet_type not in cabinet_summaries:
                cabinet_summaries[cabinet_type] = {'count': 0, 'song_counts': {}, 'prices': {}}
            cabinet_summaries[cabinet_type]['count'] += 1
            
            song_str = f"{ci.song_count}曲"
            cabinet_summaries[cabinet_type]['song_counts'][song_str] = cabinet_summaries[cabinet_type]['song_counts'].get(song_str, 0) + 1
            
            price_str = ci.get_price_display()
            cabinet_summaries[cabinet_type]['prices'][price_str] = cabinet_summaries[cabinet_type]['prices'].get(price_str, 0) + 1
        
        pin_data = {
            'id': str(pin.id),
            'latitude': pin.latitude,
            'longitude': pin.longitude,
            'building_name': pin.building_name,
            'cabinet_summaries': cabinet_summaries,
            'created_at': pin.created_at.isoformat(),
        }
        data.append(pin_data)
    
    return JsonResponse({'pins': data})


@csrf_exempt
@require_http_methods(["POST"])
def create_pin_api(request):
    """一時的なピン座標をセッションに保存"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    data = json.loads(request.body)
    latitude = data.get('latitude')
    longitude = data.get('longitude')
    
    # 座標をセッションに一時保存（ピンはまだ作成しない）
    import uuid
    temp_pin_id = str(uuid.uuid4())
    request.session['temp_pin'] = {
        'id': temp_pin_id,
        'latitude': latitude,
        'longitude': longitude
    }
    
    return JsonResponse({
        'success': True,
        'pin_id': temp_pin_id,
    })


@csrf_exempt
@require_http_methods(["POST"])
def save_cabinet_info_api(request):
    """筐体情報を保存（ピンも同時に作成）"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    data = json.loads(request.body)
    pin_id = data.get('pin_id')
    
    cabinet_type = data.get('cabinet_type')
    if cabinet_type == 'new':
        cabinet_type = data.get('new_cabinet_type')
        if not cabinet_type:
            return JsonResponse({'error': 'Cabinet type is required'}, status=400)
    
    try:
        # セッションから一時的なピン情報を取得（新規投稿の場合）
        temp_pin = request.session.get('temp_pin')
        if temp_pin and temp_pin.get('id') == pin_id:
            # 新規ピンの場合（建物名と都道府県と一緒に保存）
            pin = Pin.objects.create(
                latitude=temp_pin['latitude'],
                longitude=temp_pin['longitude'],
                building_name=data.get('building_name', ''),
                prefecture=data.get('prefecture', 'other'),
                created_by=request.user
            )
            
            # セッションから一時データを削除
            if 'temp_pin' in request.session:
                del request.session['temp_pin']
        else:
            # 既存ピンに筐体情報を追加する場合
            try:
                pin = Pin.objects.get(id=pin_id)
            except Pin.DoesNotExist:
                return JsonResponse({'error': 'Pin not found'}, status=404)
        
        cabinet_info = CabinetInfo.objects.create(
            pin=pin,
            building_name=pin.building_name,  # ピンの建物名を使用
            cabinet_type=cabinet_type,
            price=data.get('price', '100'),
            song_count=data.get('song_count', 3),
            machine_count=data.get('machine_count', 1),
            prefecture=pin.prefecture,  # ピンの都道府県を使用
            created_by=request.user,
        )
        
        return JsonResponse({
            'success': True,
            'cabinet_info_id': str(cabinet_info.id),
        })
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def get_pin_detail_api(request, pin_id):
    """ピンの詳細情報を取得"""
    try:
        pin = Pin.objects.get(id=pin_id)
    except Pin.DoesNotExist:
        return JsonResponse({'error': 'Pin not found'}, status=404)
    
    cabinet_infos = []
    for ci in pin.cabinet_infos.all():
        cabinet_infos.append({
            'id': str(ci.id),
            'building_name': ci.building_name,
            'cabinet_type': ci.cabinet_type,
            'cabinet_type_display': ci.get_cabinet_type_display(),
            'price': ci.price,
            'price_display': ci.get_price_display(),
            'song_count': ci.song_count,
            'machine_count': ci.machine_count,
            'prefecture': ci.prefecture,
            'prefecture_display': ci.get_prefecture_display(),
            'created_by': ci.created_by.username,
            'created_at': ci.created_at.isoformat(),
            'can_edit': ci.created_by == request.user,
        })
    
    return JsonResponse({
        'id': str(pin.id),
        'latitude': pin.latitude,
        'longitude': pin.longitude,
        'building_name': pin.building_name,
        'prefecture': pin.prefecture,
        'cabinet_infos': cabinet_infos,
        'created_at': pin.created_at.isoformat(),
    })


@csrf_exempt
@require_http_methods(["GET", "POST"])
def pin_comments_api(request, pin_id):
    """ピンのコメント取得・投稿"""
    try:
        pin = Pin.objects.get(id=pin_id)
    except Pin.DoesNotExist:
        return JsonResponse({'error': 'Pin not found'}, status=404)

    if request.method == "GET":
        try:
            offset = int(request.GET.get('offset', 0))
            limit = int(request.GET.get('limit', 5))
        except ValueError:
            return JsonResponse({'error': 'Invalid pagination'}, status=400)

        offset = max(offset, 0)
        limit = max(min(limit, 20), 1)

        try:
            qs = PinComment.objects.filter(pin=pin).select_related('created_by').order_by('-created_at')
            total = qs.count()
            comments = qs[offset:offset + limit]

            results = []
            for comment in comments:
                results.append({
                    'id': str(comment.id),
                    'content': comment.content,
                    'created_by': comment.created_by.username,
                    'created_at': comment.created_at.isoformat(),
                })

            return JsonResponse({
                'comments': results,
                'offset': offset,
                'limit': limit,
                'total': total,
                'has_more': (offset + limit) < total,
            })
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)

    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)

    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    content = (data.get('content') or '').strip()
    if not content:
        return JsonResponse({'error': 'Content is required'}, status=400)

    try:
        comment = PinComment.objects.create(
            pin=pin,
            content=content,
            created_by=request.user,
        )

        return JsonResponse({
            'id': str(comment.id),
            'content': comment.content,
            'created_by': comment.created_by.username,
            'created_at': comment.created_at.isoformat(),
        })
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def update_cabinet_info_api(request, cabinet_info_id):
    """筐体情報を更新"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    try:
        cabinet_info = CabinetInfo.objects.get(id=cabinet_info_id)
    except CabinetInfo.DoesNotExist:
        return JsonResponse({'error': 'Cabinet info not found'}, status=404)
    
    if cabinet_info.created_by != request.user:
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    
    data = json.loads(request.body)
    cabinet_info.building_name = data.get('building_name', cabinet_info.building_name)
    cabinet_info.price = data.get('price', cabinet_info.price)
    cabinet_info.song_count = data.get('song_count', cabinet_info.song_count)
    cabinet_info.machine_count = data.get('machine_count', cabinet_info.machine_count)
    cabinet_info.prefecture = data.get('prefecture', cabinet_info.prefecture)
    cabinet_info.save()
    
    return JsonResponse({'success': True})


@csrf_exempt
@require_http_methods(["GET"])
def get_cabinet_info_api(request, cabinet_info_id):
    """筐体情報を取得（編集用）"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    try:
        cabinet_info = CabinetInfo.objects.get(id=cabinet_info_id)
    except CabinetInfo.DoesNotExist:
        return JsonResponse({'error': 'Cabinet info not found'}, status=404)
    
    if cabinet_info.created_by != request.user:
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    
    return JsonResponse({
        'id': str(cabinet_info.id),
        'pin_id': str(cabinet_info.pin.id),
        'building_name': cabinet_info.building_name,
        'cabinet_type': cabinet_info.cabinet_type,
        'price': cabinet_info.price,
        'song_count': int(cabinet_info.song_count),
        'machine_count': int(cabinet_info.machine_count),
        'prefecture': cabinet_info.prefecture,
    })


@csrf_exempt
@require_http_methods(["POST"])
def edit_cabinet_info_api(request, cabinet_info_id):
    """筐体情報を編集"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    try:
        cabinet_info = CabinetInfo.objects.get(id=cabinet_info_id)
    except CabinetInfo.DoesNotExist:
        return JsonResponse({'error': 'Cabinet info not found'}, status=404)
    
    if cabinet_info.created_by != request.user:
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    
    data = json.loads(request.body)
    
    cabinet_type = data.get('cabinet_type')
    if cabinet_type == 'new':
        cabinet_type = data.get('new_cabinet_type')
        if not cabinet_type:
            return JsonResponse({'error': 'Cabinet type is required'}, status=400)
    
    # 筐体情報を更新
    cabinet_info.building_name = data.get('building_name', '')
    cabinet_info.cabinet_type = cabinet_type
    cabinet_info.price = data.get('price', '100')
    cabinet_info.song_count = data.get('song_count', 3)
    cabinet_info.machine_count = data.get('machine_count', 1)
    cabinet_info.prefecture = data.get('prefecture', 'other')
    cabinet_info.save()
    
    return JsonResponse({
        'success': True,
        'cabinet_info_id': str(cabinet_info.id),
    })
    
@csrf_exempt
@require_http_methods(["POST"])
def delete_cabinet_info_api(request, cabinet_info_id):
    """筐体情報を削除"""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authenticated'}, status=401)
    
    try:
        cabinet_info = CabinetInfo.objects.get(id=cabinet_info_id)
    except CabinetInfo.DoesNotExist:
        return JsonResponse({'error': 'Cabinet info not found'}, status=404)
    
    if cabinet_info.created_by != request.user:
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    
    pin = cabinet_info.pin
    cabinet_info.delete()
    
    # ピンに情報がなくなったら削除
    if not pin.cabinet_infos.exists():
        pin.delete()
    
    return JsonResponse({'success': True})


@csrf_exempt
@require_http_methods(["GET"])
def search_pins_api(request):
    """ピンを検索"""
    query = request.GET.get('q', '').strip()
    user_lat = request.GET.get('lat')
    user_lng = request.GET.get('lng')
    
    if not query:
        return JsonResponse({'results': []})
    
    keywords = query.split()
    
    # すべてのピンを取得（建物名と筐体情報を含める）
    pins = Pin.objects.prefetch_related('cabinet_infos').all()
    
    # 建物単位で結果をまとめる
    results_dict = {}
    
    for pin in pins:
        for ci in pin.cabinet_infos.all():
            # キーワードマッチング確認
            keyword_match = False
            cabinet_display = ci.get_cabinet_type_display()
            
            # すべてのキーワードをチェック
            for keyword in keywords:
                keyword_lower = keyword.lower()
                # 建物名、筐体コード、筐体表示名で検索
                if (keyword_lower in ci.building_name.lower() or
                    keyword_lower in ci.cabinet_type.lower() or
                    keyword_lower in cabinet_display.lower()):
                    keyword_match = True
                    break
            
            if keyword_match:
                # 建物ごとに集約（重複排除）
                key = f"{pin.id}_{ci.building_name}"
                if key not in results_dict:
                    results_dict[key] = {
                        'pin_id': str(pin.id),
                        'building_name': ci.building_name,
                        'latitude': float(pin.latitude),
                        'longitude': float(pin.longitude),
                        'prefecture': ci.get_prefecture_display(),
                        'cabinet_type_display': ci.get_cabinet_type_display(),
                        'price': ci.get_price_display(),
                    }
    
    # 距離を計算して結果を変換
    results = list(results_dict.values())
    
    if user_lat and user_lng:
        try:
            user_lat = float(user_lat)
            user_lng = float(user_lng)
            
            # 距離を計算
            for result in results:
                distance = calculate_distance(
                    user_lat, user_lng, 
                    result['latitude'], result['longitude']
                )
                result['distance'] = distance
            
            # 距離でソート
            results.sort(key=lambda x: x['distance'])
        except (ValueError, TypeError):
            pass
    
    return JsonResponse({'results': results})


def calculate_distance(lat1, lng1, lat2, lng2):
    """ハバーサイン公式で距離を計算（km）"""
    R = 6371  # 地球の半径（km）
    
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lng = math.radians(lng2 - lng1)
    
    a = math.sin(delta_lat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lng / 2) ** 2
    c = 2 * math.asin(math.sqrt(a))
    
    return R * c


@csrf_exempt
@require_http_methods(["GET"])
def advanced_search_api(request):
    """詳細検索"""
    query = Pin.objects.all().prefetch_related('cabinet_infos')
    
    # フィルタリング
    building_name = request.GET.get('building_name', '').strip()
    if building_name:
        query = query.filter(building_name__icontains=building_name)
    
    price = request.GET.get('price', '').strip()
    if price:
        query = query.filter(cabinet_infos__price=price)
    
    song_count = request.GET.get('song_count')
    if song_count:
        query = query.filter(cabinet_infos__song_count=int(song_count))
    
    prefecture = request.GET.get('prefecture', '').strip()
    if prefecture:
        query = query.filter(prefecture=prefecture)
    
    cabinet_types = request.GET.getlist('cabinet_types')
    logic = request.GET.get('cabinet_logic', 'or')  # 'and' or 'or'
    
    if cabinet_types:
        if logic == 'and':
            for ct in cabinet_types:
                query = query.filter(cabinet_infos__cabinet_type=ct)
        else:
            query = query.filter(cabinet_infos__cabinet_type__in=cabinet_types)
    
    query = query.distinct()
    
    results = []
    for pin in query:
        # フィルタリング条件に合う筐体を確認（検索結果に含めるかの判定用）
        cabinet_infos_filtered = pin.cabinet_infos.all()
        if price:
            cabinet_infos_filtered = cabinet_infos_filtered.filter(price=price)
        if song_count:
            cabinet_infos_filtered = cabinet_infos_filtered.filter(song_count=int(song_count))
        if cabinet_types:
            cabinet_infos_filtered = cabinet_infos_filtered.filter(cabinet_type__in=cabinet_types)

        if not cabinet_infos_filtered.exists():
            continue

        # 表示用には建物内のすべての筐体を取得
        cabinet_infos = []
        for ci in pin.cabinet_infos.all():
            cabinet_infos.append({
                'id': str(ci.id),
                'cabinet_type_display': ci.get_cabinet_type_display(),
                'price_display': ci.get_price_display(),
                'song_count': ci.song_count,
                'machine_count': ci.machine_count,
                'prefecture_display': ci.get_prefecture_display(),
            })

        prefecture_display = dict(PREFECTURE_CHOICES).get(pin.prefecture, 'その他')

        results.append({
            'pin_id': str(pin.id),
            'latitude': pin.latitude,
            'longitude': pin.longitude,
            'building_name': pin.building_name,
            'prefecture': pin.prefecture,
            'prefecture_display': prefecture_display,
            'cabinet_infos': cabinet_infos,
        })
    
    return JsonResponse({'results': results})


@csrf_exempt
@require_http_methods(["GET"])
def get_cabinet_types_api(request):
    """既存筐体タイプのリストを取得"""
    # 既存のすべての筐体情報から重複なしで筐体タイプを取得
    cabinet_types = CabinetInfo.objects.values_list('cabinet_type', flat=True).distinct().order_by('cabinet_type')
    
    # 各筐体タイプの表示名を取得
    cabinet_list = []
    for cabinet_type in cabinet_types:
        # 一時的なCabinetInfoオブジェクトを作成して表示名を取得
        temp_ci = CabinetInfo(cabinet_type=cabinet_type)
        cabinet_list.append({
            'value': cabinet_type,
            'display': temp_ci.get_cabinet_type_display()
        })
    
    return JsonResponse({'cabinet_types': cabinet_list})

