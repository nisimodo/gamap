from django.test import TestCase, Client
from django.urls import reverse
from .models import CustomUser, Pin, CabinetInfo

class AuthenticationTestCase(TestCase):
    def setUp(self):
        self.client = Client()
        
    def test_user_registration(self):
        """ユーザー登録テスト"""
        response = self.client.post(reverse('register'), {
            'username': 'testuser',
            'password': 'testpass123'
        }, content_type='application/json')
        
        # ユーザーが作成されたか確認
        user = CustomUser.objects.get(username='testuser')
        self.assertIsNotNone(user)
    
    def test_user_login(self):
        """ユーザーログインテスト"""
        # テストユーザー作成
        CustomUser.objects.create_user(username='testuser', password='testpass123')
        
        response = self.client.post(reverse('login'), {
            'username': 'testuser',
            'password': 'testpass123'
        }, content_type='application/json')
        
        data = response.json()
        self.assertTrue(data['success'])


class PinTestCase(TestCase):
    def setUp(self):
        self.client = Client()
        self.user = CustomUser.objects.create_user(username='testuser', password='testpass123')
        self.client.login(username='testuser', password='testpass123')
    
    def test_create_pin(self):
        """ピン作成テスト"""
        response = self.client.post(reverse('create_pin_api'), {
            'latitude': 35.6762,
            'longitude': 139.6503
        }, content_type='application/json')
        
        data = response.json()
        self.assertTrue(data['success'])
        
        # ピンが作成されたか確認
        pin = Pin.objects.get(id=data['pin_id'])
        self.assertEqual(pin.latitude, 35.6762)
        self.assertEqual(pin.longitude, 139.6503)
    
    def test_get_pins(self):
        """ピン一覧取得テスト"""
        # テストピン作成
        pin = Pin.objects.create(
            latitude=35.6762,
            longitude=139.6503,
            created_by=self.user
        )
        
        response = self.client.get(reverse('get_pins_api'))
        data = response.json()
        
        self.assertEqual(len(data['pins']), 1)
        self.assertEqual(data['pins'][0]['id'], str(pin.id))


class CabinetInfoTestCase(TestCase):
    def setUp(self):
        self.client = Client()
        self.user = CustomUser.objects.create_user(username='testuser', password='testpass123')
        self.client.login(username='testuser', password='testpass123')
        
        self.pin = Pin.objects.create(
            latitude=35.6762,
            longitude=139.6503,
            created_by=self.user
        )
    
    def test_save_cabinet_info(self):
        """筐体情報保存テスト"""
        response = self.client.post(reverse('save_cabinet_info_api'), {
            'pin_id': str(self.pin.id),
            'building_name': 'テストビル',
            'cabinet_type': 'bemani',
            'price': '100',
            'song_count': 3,
            'prefecture': 'tokyo',
            'comments': ['テスト備考']
        }, content_type='application/json')
        
        data = response.json()
        self.assertTrue(data['success'])
        
        # 筐体情報が保存されたか確認
        cabinet_info = CabinetInfo.objects.get(id=data['cabinet_info_id'])
        self.assertEqual(cabinet_info.building_name, 'テストビル')
        self.assertEqual(cabinet_info.cabinet_type, 'bemani')


class SearchTestCase(TestCase):
    def setUp(self):
        self.client = Client()
        self.user = CustomUser.objects.create_user(username='testuser', password='testpass123')
        
        # テストデータ作成
        self.pin = Pin.objects.create(
            latitude=35.6762,
            longitude=139.6503,
            created_by=self.user
        )
        
        self.cabinet_info = CabinetInfo.objects.create(
            pin=self.pin,
            building_name='ゴーゴー',
            cabinet_type='bemani',
            price='100',
            song_count=3,
            prefecture='tokyo',
            created_by=self.user
        )
    
    def test_search_pins(self):
        """ピン検索テスト"""
        response = self.client.get(reverse('search_pins_api'), {'q': 'ゴーゴー'})
        data = response.json()
        
        self.assertEqual(len(data['results']), 1)
        self.assertEqual(data['results'][0]['building_name'], 'ゴーゴー')

