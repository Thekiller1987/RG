import React, { useState, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { FaLock, FaArrowLeft, FaShieldAlt } from 'react-icons/fa';
import { validateWholesalePin } from '../service/api';
import { useAuth } from '../context/AuthContext';

export const WHOLESALE_PIN_SESSION_KEY = 'wholesale_pin_verified_v1';

export const isWholesaleSessionUnlocked = () => {
  try {
    return sessionStorage.getItem(WHOLESALE_PIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
};

export const markWholesaleSessionUnlocked = () => {
  try {
    sessionStorage.setItem(WHOLESALE_PIN_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
};

export const clearWholesaleSession = () => {
  try {
    sessionStorage.removeItem(WHOLESALE_PIN_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
};

const GateWrapper = styled.div`
  min-height: 100vh;
  background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 50%, #f5f3ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
`;

const GateCard = styled.div`
  background: #ffffff;
  width: 100%;
  max-width: 420px;
  border-radius: 20px;
  padding: 2.25rem 2rem;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.14);
  border: 1px solid #e2e8f0;
  text-align: center;
`;

const IconBadge = styled.div`
  width: 68px;
  height: 68px;
  border-radius: 18px;
  background: #ede9fe;
  color: #7c3aed;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.85rem;
  margin: 0 auto 1.25rem;
`;

const PinInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 14px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 12px;
  font-size: 1.75rem;
  text-align: center;
  letter-spacing: 0.6rem;
  font-family: 'Roboto Mono', monospace;
  font-weight: 700;
  color: #0f172a;
  outline: none;
  margin: 1.25rem 0 0.75rem;
  transition: all 0.2s;

  &:focus {
    border-color: #7c3aed;
    box-shadow: 0 0 0 4px rgba(124, 58, 237, 0.14);
  }
`;

const SubmitBtn = styled.button`
  width: 100%;
  padding: 13px 20px;
  border-radius: 12px;
  border: none;
  background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
  color: #ffffff;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 10px 20px -5px rgba(124, 58, 237, 0.35);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const BackBtn = styled.button`
  margin-top: 1rem;
  background: transparent;
  border: none;
  color: #64748b;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;

  &:hover {
    background: #f1f5f9;
    color: #0f172a;
  }
`;

export default function WholesalePinGate({ children }) {
  const [unlocked, setUnlocked] = useState(() => isWholesaleSessionUnlocked());
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const { token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!unlocked) {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [unlocked]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pin.trim() || loading) return;

    setLoading(true);
    setError('');
    try {
      const res = await validateWholesalePin(pin.trim(), token);
      if (res?.success) {
        markWholesaleSessionUnlocked();
        setUnlocked(true);
      } else {
        setError(res?.message || 'PIN incorrecto.');
        setPin('');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'PIN incorrecto.');
      setPin('');
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  if (unlocked) return children;

  return (
    <GateWrapper>
      <GateCard>
        <IconBadge>
          <FaShieldAlt />
        </IconBadge>
        <h2 style={{ margin: '0 0 0.4rem', color: '#0f172a', fontSize: '1.45rem', fontWeight: 800 }}>
          Acceso Privado Mayorista
        </h2>
        <p style={{ margin: 0, color: '#64748b', fontSize: '0.92rem', lineHeight: 1.45 }}>
          Módulo aislado de precios A, B y C, catálogos y facturación mayorista. Ingresa el PIN de seguridad para continuar.
        </p>

        <form onSubmit={handleSubmit}>
          <PinInput
            ref={inputRef}
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''));
              setError('');
            }}
            placeholder="••••"
            disabled={loading}
            autoComplete="off"
          />

          <div style={{ minHeight: '1.35rem', color: '#dc2626', fontSize: '0.88rem', fontWeight: 600, marginBottom: '0.75rem' }}>
            {error}
          </div>

          <SubmitBtn type="submit" disabled={loading || pin.length < 4}>
            <FaLock size={14} /> {loading ? 'Validando PIN...' : 'Desbloquear Módulo Mayorista'}
          </SubmitBtn>
        </form>

        <BackBtn type="button" onClick={() => navigate('/dashboard')}>
          <FaArrowLeft size={12} /> Volver al Dashboard
        </BackBtn>
      </GateCard>
    </GateWrapper>
  );
}
