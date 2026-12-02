import asyncio

from app.security import issue_bot_token, issue_service_token
from support import ASGITestCase


class AreaProfileTests(ASGITestCase):
    route = '/api/v1/areas/area-demo/profile'
    fields = {'name': 'Horta do sítio', 'crop': 'Feijão', 'soil': 'Misto', 'irrigation': 'Não sei', 'revision': 0}

    async def test_area_profile_persists_and_distinguishes_area_from_points(self):
        _, before, _ = await self.request('/api/v1/areas', method='GET', token=False)
        self.assertEqual(before, {'items': [{'area_id': 'area-demo', 'profile': None}]})
        token = issue_service_token(self.database, 'area-editor')
        code, saved, _ = await self.request(self.route, self.fields, method='PUT', token=token)
        self.assertEqual(code, 200)
        self.assertEqual(saved['profile']['revision'], 1)
        self.database.initialize()
        _, listed, _ = await self.request('/api/v1/areas', method='GET', token=False)
        self.assertEqual(listed['items'], [saved])
        _, devices, _ = await self.request('/api/v1/devices', method='GET', token=False)
        self.assertEqual([node['area_id'] for node in devices['items'] if node['role'] == 'node'], ['area-demo', 'area-demo'])

    async def test_edition_is_scoped_and_validated(self):
        token = issue_service_token(self.database, 'area-editor')
        bot_token = issue_bot_token(self.database)
        for wrong_token in (False, self.token, bot_token):
            result = await self.request(self.route, self.fields, method='PUT', token=wrong_token)
            self.assertEqual(result[0], 401)
        result = await self.request('/api/v1/areas/area-inexistente/profile', self.fields, method='PUT', token=token)
        self.assertEqual(result[0], 404)
        result = await self.request(self.route, {**self.fields, 'crop': '   '}, method='PUT', token=token)
        self.assertEqual(result[0], 422)
        self.assertEqual((await self.request('/api/v1/internal/bot-config', method='GET', token=token))[0], 401)
        code, _, headers = await self.request(self.route, method='OPTIONS', token=False, headers={
            'origin': 'http://localhost:5173',
            'access-control-request-method': 'PUT',
            'access-control-request-headers': 'authorization,content-type',
        })
        self.assertEqual(code, 200)
        self.assertIn('PUT', headers['access-control-allow-methods'])

    async def test_concurrent_edits_and_retry_preserve_the_committed_profile(self):
        token = issue_service_token(self.database, 'area-editor')
        updates = [self.fields, {**self.fields, 'crop': 'Milho'}]
        responses = await asyncio.gather(*(self.request(self.route, update, method='PUT', token=token) for update in updates))
        self.assertEqual(sorted(result[0] for result in responses), [200, 409])
        committed = next(result[1] for result in responses if result[0] == 200)
        committed_crop = committed['profile']['crop']
        code, retry, _ = await self.request(self.route, {**self.fields, 'crop': committed_crop}, method='PUT', token=token)
        self.assertEqual((code, retry), (200, committed))
        code, updated, _ = await self.request(self.route, {**self.fields, 'crop': 'Batata', 'revision': 1}, method='PUT', token=token)
        self.assertEqual(code, 200)
        self.assertEqual(updated['profile']['crop'], 'Batata')
        self.assertEqual(updated['profile']['revision'], 2)
