import { useState } from 'react';
import { saveFarmArea, type FarmArea, type FarmFields } from '../data/api';

export type FarmDraft = { area: string; crop: string; soil: string; irrigation: string };
export const emptyFarm: FarmDraft = { area: '', crop: '', soil: '', irrigation: '' };

export function FarmInputs({ draft, onChange }: { draft: FarmDraft; onChange(value: FarmDraft): void }) {
  return <>
    <label className="field">Nome da lavoura<input required value={draft.area} onChange={e => onChange({ ...draft, area: e.target.value })} placeholder="Ex.: Horta do sítio" maxLength={80} /></label>
    <label className="field">O que você cultiva?<input required value={draft.crop} onChange={e => onChange({ ...draft, crop: e.target.value })} placeholder="Ex.: milho, feijão, hortaliças" maxLength={80} /></label>
    <label className="field">Tipo de solo<select required value={draft.soil} onChange={e => onChange({ ...draft, soil: e.target.value })}><option value="">Selecione</option>{['Argiloso', 'Arenoso', 'Misto', 'Não sei informar'].map(value => <option key={value}>{value}</option>)}</select></label>
    <label className="field">Possui irrigação?<select required value={draft.irrigation} onChange={e => onChange({ ...draft, irrigation: e.target.value })}><option value="">Selecione</option>{['Sim', 'Não', 'Não sei'].map(value => <option key={value}>{value}</option>)}</select></label>
  </>;
}

function profileDraft(profile: FarmFields): FarmDraft {
  return { area: profile.name, crop: profile.crop, soil: profile.soil, irrigation: profile.irrigation };
}

type AreaFormProps = {
  area: FarmArea;
  base: string;
  localDraft: FarmDraft;
  onSaving(saving: boolean): void;
  onSaved(area: FarmArea): void;
  onReload(): void;
};

function AreaForm({ area, base, localDraft, onSaving, onSaved, onReload }: AreaFormProps) {
  const [draft, setDraft] = useState(() => area.profile ? profileDraft(area.profile) : emptyFarm);
  const [revision] = useState(area.profile?.revision ?? 0);
  const [canImport] = useState(!area.profile && Object.values(localDraft).some(Boolean));
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (busy) return;
    setError('');
    const fields = { name: draft.area.trim(), crop: draft.crop.trim(), soil: draft.soil, irrigation: draft.irrigation };
    if (!fields.name || !fields.crop || !token.trim()) {
      setError('Informe o nome, a cultura e a credencial de edição.');
      return;
    }
    setBusy(true);
    onSaving(true);
    try {
      const saved = await saveFarmArea(base, area.area_id, { ...fields, revision }, token.trim());
      onSaved(saved);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar o perfil.');
    } finally {
      setBusy(false);
      onSaving(false);
    }
  }

  return <form onSubmit={event => { event.preventDefault(); void save(); }}>
    <fieldset className="triage-form farm-fields" disabled={busy}>
      {canImport && <button type="button" className="button secondary triage-wide" onClick={() => setDraft(localDraft)}>Preencher com o cadastro deste navegador</button>}
      <FarmInputs draft={draft} onChange={setDraft} />
      <label className="field triage-wide">Credencial de edição<input type="password" value={token} onChange={event => setToken(event.target.value)} autoComplete="off" required /></label>
      {error && <div className="triage-wide"><p className="error" role="alert">{error}</p><button type="button" className="button secondary" onClick={onReload}>Recarregar áreas</button></div>}
      <button className="button primary-button" type="submit">{busy ? 'Salvando…' : 'Salvar e voltar ao painel'}</button>
    </fieldset>
  </form>;
}

export function LiveFarmTriage({ areas, preferredArea, loading, error, ...props }: Omit<AreaFormProps, 'area'> & {
  areas: FarmArea[]; preferredArea?: string; loading: boolean; error: string;
}) {
  const [areaId, setAreaId] = useState(preferredArea ?? '');
  const [saving, setSaving] = useState(false);
  const area = areas.find(item => item.area_id === areaId) ?? areas[0];
  if (loading) return <p role="status">Carregando áreas do monitoramento…</p>;
  if (error) return <><p className="error" role="alert">{error}</p><button className="button secondary" onClick={props.onReload}>Recarregar áreas</button></>;
  if (!area) return <p className="empty">O backend ainda não tem pontos cadastrados. As áreas aparecem aqui após cadastrar um ponto de monitoramento.</p>;
  return <>
    <p className="muted">O perfil fica salvo na área selecionada e pode ser consultado no painel e no bot.</p>
    <label className="field">Área de monitoramento<select disabled={saving} value={area.area_id} onChange={event => setAreaId(event.target.value)}>{areas.map(item => <option key={item.area_id} value={item.area_id}>{item.profile ? `${item.profile.name} (${item.area_id})` : item.area_id}</option>)}</select></label>
    <AreaForm key={area.area_id} {...props} area={area} onSaving={value => { setSaving(value); props.onSaving(value); }} />
  </>;
}
