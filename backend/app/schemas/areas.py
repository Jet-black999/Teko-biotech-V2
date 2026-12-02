from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from .readings import StrictModel

ProfileText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80, pattern=r'^[^\x00-\x1F\x7F]+$')]


class FarmFields(StrictModel):
    name: ProfileText
    crop: ProfileText
    soil: Literal['Argiloso', 'Arenoso', 'Misto', 'Não sei informar']
    irrigation: Literal['Sim', 'Não', 'Não sei']


class FarmUpdate(FarmFields):
    revision: Annotated[int, Field(strict=True, ge=0, le=2**53 - 1)]


class FarmProfile(FarmUpdate):
    updated_at: str


class Area(StrictModel):
    area_id: str
    profile: FarmProfile | None


class AreaList(StrictModel):
    items: list[Area]
