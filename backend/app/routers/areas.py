from fastapi import APIRouter, Depends, HTTPException, Request

from ..schemas.areas import Area, AreaList, FarmUpdate
from ..schemas.readings import Identifier
from ..security import authenticated_area_editor
from ..services.areas import ProfileConflict, UnknownArea, list_areas, save_profile

router = APIRouter(prefix='/api/v1/areas', tags=['Áreas de monitoramento'])


@router.get('', response_model=AreaList, summary='Consultar áreas e seus perfis de lavoura')
def areas(request: Request) -> dict:
    return list_areas(request.app.state.database)


@router.put('/{area_id}/profile', response_model=Area, dependencies=[Depends(authenticated_area_editor)],
            summary='Salvar o perfil de uma área existente')
def profile(area_id: Identifier, body: FarmUpdate, request: Request) -> dict:
    try:
        return save_profile(request.app.state.database, area_id, body)
    except UnknownArea as exc:
        raise HTTPException(404, 'Área não encontrada no catálogo de pontos.') from exc
    except ProfileConflict as exc:
        raise HTTPException(409, 'O cadastro mudou em outro dispositivo. Recarregue os dados antes de editar.') from exc
