import React, { useState, useMemo } from 'react';
import styled, { keyframes } from 'styled-components';
import { FaMapMarkerAlt, FaPlus, FaCheck, FaTimes, FaSpinner } from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import * as api from '../service/api';

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const Spin = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const Box = styled.div`
  margin-top: 1rem;
  padding: 1rem;
  border-radius: 12px;
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
`;

const Title = styled.div`
  font-size: 0.82rem;
  font-weight: 800;
  color: #1e3a8a;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 0.85rem;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  grid-column: ${p => (p.$full ? '1 / -1' : 'auto')};

  label {
    font-size: 0.76rem;
    font-weight: 700;
    color: #475569;
  }

  select, input {
    width: 100%;
    box-sizing: border-box;
    padding: 8.5px 10px;
    border: 1.5px solid #cbd5e1;
    border-radius: 9px;
    font-size: 0.86rem;
    background: #ffffff;
    color: #0f172a;
    outline: none;

    &:focus {
      border-color: #2563eb;
    }
  }
`;

const Row = styled.div`
  display: flex;
  gap: 6px;
  align-items: center;
`;

const MiniBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  min-width: 36px;
  padding: 0 9px;
  border-radius: 9px;
  border: 1px solid ${p => (p.$primary ? '#2563eb' : '#cbd5e1')};
  background: ${p => (p.$primary ? '#2563eb' : '#ffffff')};
  color: ${p => (p.$primary ? '#ffffff' : '#334155')};
  cursor: pointer;
  flex-shrink: 0;

  &:hover:not(:disabled) {
    filter: brightness(0.95);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export default function WarehouseLocationFields({
  locations = [],
  idSeccion,
  idEstante,
  ubicacionNota,
  onChangeSeccion,
  onChangeEstante,
  onChangeNota,
  onLocationsReload,
}) {
  const [quickAdd, setQuickAdd] = useState(null); // 'section' | 'shelf' | null
  const [quickName, setQuickName] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);

  const selectedSection = useMemo(
    () => (Array.isArray(locations) ? locations : []).find((s) => String(s.id_seccion) === String(idSeccion || '')),
    [locations, idSeccion]
  );

  const shelves = selectedSection?.estantes || [];

  const handleQuickCreate = async () => {
    if (!quickName.trim()) return;
    setSavingQuick(true);
    try {
      const token = localStorage.getItem('token');
      if (quickAdd === 'section') {
        const created = await api.createLocationSection({ nombre: quickName.trim() }, token);
        await onLocationsReload?.();
        if (created?.id_seccion) {
          onChangeSeccion(String(created.id_seccion));
          onChangeEstante('');
        }
        toast.success(`Sección "${quickName.trim()}" creada.`);
      } else if (quickAdd === 'shelf' && idSeccion) {
        const created = await api.createLocationShelf(
          { id_seccion: Number(idSeccion), nombre: quickName.trim() },
          token
        );
        await onLocationsReload?.();
        if (created?.id_estante) onChangeEstante(String(created.id_estante));
        toast.success(`Estante "${quickName.trim()}" creado.`);
      }
      setQuickAdd(null);
      setQuickName('');
    } catch (err) {
      toast.error(err.message || 'No se pudo crear la ubicación.');
    } finally {
      setSavingQuick(false);
    }
  };

  return (
    <Box>
      <Title>
        <FaMapMarkerAlt /> Ubicación en Bodega (Opcional)
      </Title>

      <Grid>
        <Field>
          <label>Sección</label>
          <Row>
            <select
              value={idSeccion || ''}
              onChange={(e) => {
                onChangeSeccion(e.target.value);
                onChangeEstante('');
              }}
            >
              <option value="">-- Sin sección --</option>
              {(Array.isArray(locations) ? locations : []).map((s) => (
                <option key={s.id_seccion} value={s.id_seccion}>{s.nombre}</option>
              ))}
            </select>
            <MiniBtn
              type="button"
              title="Crear nueva sección rápido"
              onClick={() => { setQuickAdd(quickAdd === 'section' ? null : 'section'); setQuickName(''); }}
            >
              <FaPlus size={12} />
            </MiniBtn>
          </Row>
        </Field>

        <Field>
          <label>Estante / Ubicación</label>
          <Row>
            <select
              value={idEstante || ''}
              onChange={(e) => onChangeEstante(e.target.value)}
              disabled={!idSeccion}
            >
              <option value="">{idSeccion ? '-- Sin estante específico --' : 'Elige sección primero'}</option>
              {shelves.map((sh) => (
                <option key={sh.id_estante} value={sh.id_estante}>{sh.nombre}</option>
              ))}
            </select>
            <MiniBtn
              type="button"
              disabled={!idSeccion}
              title="Crear nuevo estante rápido"
              onClick={() => { setQuickAdd(quickAdd === 'shelf' ? null : 'shelf'); setQuickName(''); }}
            >
              <FaPlus size={12} />
            </MiniBtn>
          </Row>
        </Field>

        {quickAdd && (
          <Field $full>
            <Row style={{ background: '#eff6ff', padding: 8, borderRadius: 10, border: '1px solid #bfdbfe' }}>
              <input
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={quickAdd === 'section' ? 'Nombre de la nueva sección...' : 'Nombre del nuevo estante...'}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickCreate();
                  }
                }}
              />
              <MiniBtn type="button" $primary disabled={savingQuick} onClick={handleQuickCreate} title="Guardar">
                {savingQuick ? <Spin /> : <FaCheck size={12} />}
              </MiniBtn>
              <MiniBtn type="button" onClick={() => setQuickAdd(null)} title="Cancelar">
                <FaTimes size={12} />
              </MiniBtn>
            </Row>
          </Field>
        )}

        <Field $full>
          <label>Referencia / Nota de Ubicación (Opcional)</label>
          <input
            value={ubicacionNota || ''}
            onChange={(e) => onChangeNota(e.target.value)}
            placeholder="Ej: Nivel 2, caja azul, fondo derecha..."
            maxLength={150}
          />
        </Field>
      </Grid>
    </Box>
  );
}
