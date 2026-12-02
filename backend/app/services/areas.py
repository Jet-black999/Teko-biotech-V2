from ..database import Database, utc_now
from ..schemas.areas import FarmUpdate


class UnknownArea(Exception):
    pass


class ProfileConflict(Exception):
    pass


def list_areas(database: Database) -> dict:
    with database.connection(readonly=True) as connection:
        rows = connection.execute('''
            SELECT areas.area_id, p.name, p.crop, p.soil, p.irrigation, p.revision, p.updated_at
            FROM (SELECT DISTINCT area_id FROM nodes) AS areas
            LEFT JOIN farm_profiles AS p ON p.area_id = areas.area_id
            ORDER BY areas.area_id
        ''')
        items = []
        for row in rows:
            profile = dict(row)
            area_id = profile.pop('area_id')
            items.append({'area_id': area_id, 'profile': profile if profile['revision'] is not None else None})
        return {'items': items}


def save_profile(database: Database, area_id: str, update: FarmUpdate) -> dict:
    fields = update.model_dump(exclude={'revision'})
    with database.transaction() as connection:
        if not connection.execute('SELECT 1 FROM nodes WHERE area_id = ? LIMIT 1', (area_id,)).fetchone():
            raise UnknownArea
        current = connection.execute('SELECT * FROM farm_profiles WHERE area_id = ?', (area_id,)).fetchone()
        if current and all(current[key] == value for key, value in fields.items()):
            return {'area_id': area_id, 'profile': {key: current[key] for key in (*fields, 'revision', 'updated_at')}}
        current_revision = current['revision'] if current else 0
        if current_revision != update.revision:
            raise ProfileConflict
        profile = {**fields, 'revision': current_revision + 1, 'updated_at': utc_now()}
        connection.execute('''
            INSERT INTO farm_profiles (area_id, name, crop, soil, irrigation, revision, updated_at)
            VALUES (:area_id, :name, :crop, :soil, :irrigation, :revision, :updated_at)
            ON CONFLICT(area_id) DO UPDATE SET
                name = excluded.name, crop = excluded.crop, soil = excluded.soil,
                irrigation = excluded.irrigation, revision = excluded.revision, updated_at = excluded.updated_at
        ''', {'area_id': area_id, **profile})
        return {'area_id': area_id, 'profile': profile}
