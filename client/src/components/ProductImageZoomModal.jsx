import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaTimes, FaSearchPlus, FaSearchMinus, FaUndo, FaSpinner, FaImage
} from 'react-icons/fa';
import { fetchProductImage, getCachedImage } from '../service/api';

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const Spin = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.88);
  backdrop-filter: blur(6px);
  z-index: 10050;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  user-select: none;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
`;

const TopBar = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  padding: calc(env(safe-area-inset-top, 0px) + 14px) 18px 14px;
  background: linear-gradient(180deg, rgba(2, 6, 23, 0.82) 0%, rgba(2, 6, 23, 0) 100%);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  z-index: 10060;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;

const ProductTitle = styled.div`
  color: #f8fafc;
  min-width: 0;

  strong {
    display: block;
    font-size: 0.96rem;
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 72vw;
  }

  small {
    color: #94a3b8;
    font-size: 0.76rem;
  }
`;

const CloseBtn = styled.button`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;

  &:hover {
    background: rgba(239, 68, 68, 0.85);
  }
`;

const Stage = styled.div`
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
  cursor: ${p => (p.$zoomed ? (p.$dragging ? 'grabbing' : 'grab') : 'zoom-in')};
`;

const ZoomImage = styled.img`
  max-width: 92vw;
  max-height: 78vh;
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
  will-change: transform;
  pointer-events: none;
`;

const FloatingControls = styled.div`
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 22px);
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border-radius: 99px;
  background: rgba(15, 23, 42, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  z-index: 10060;
`;

const CtrlBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 36px;
  min-width: 36px;
  padding: 0 11px;
  border-radius: 99px;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: #f8fafc;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.22);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const ZoomBadge = styled.span`
  min-width: 54px;
  text-align: center;
  color: #38bdf8;
  font-size: 0.82rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
`;

const MIN_SCALE = 1;
const MAX_SCALE = 5;

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const getTouchDistance = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

/**
 * Visor interactivo de imagen de producto con zoom para Móvil (pinch + doble toque + arrastre)
 * y PC (rueda del mouse + doble clic + arrastre). Portalizado en document.body.
 */
export default function ProductImageZoomModal({ product, imageUrl, title, subtitle, onClose }) {
  const [src, setSrc] = useState(imageUrl || null);
  const [loading, setLoading] = useState(false);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const pinchRef = useRef({ active: false, startDist: 0, startScale: 1 });
  const lastTapRef = useRef(0);

  const isOpen = Boolean(product || imageUrl);

  const resetZoom = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    resetZoom();

    if (imageUrl) {
      setSrc(imageUrl);
      setLoading(false);
      return;
    }
    if (product?.imagen) {
      setSrc(product.imagen);
      setLoading(false);
      return;
    }
    if (product?.id_producto) {
      const cached = getCachedImage(product.id_producto);
      if (cached && cached !== 'none' && cached !== 'loading') {
        setSrc(cached);
        setLoading(false);
        return;
      }
      if (cached === 'none') {
        setSrc(null);
        setLoading(false);
        return;
      }
      let cancelled = false;
      setSrc(null);
      setLoading(true);
      const token = localStorage.getItem('token');
      fetchProductImage(product.id_producto, token)
        .then((res) => {
          const img = typeof res === 'string' ? res : res?.imagen;
          if (!cancelled) setSrc(img || null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => { cancelled = true; };
    }
  }, [isOpen, imageUrl, product, resetZoom]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === '+' || e.key === '=') setScale((s) => clamp(Number((s + 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE));
      if (e.key === '-') {
        setScale((s) => {
          const next = clamp(Number((s - 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE);
          if (next <= 1) setPos({ x: 0, y: 0 });
          return next;
        });
      }
      if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, resetZoom]);

  if (!isOpen) return null;

  const zoomStep = (delta) => {
    setScale((prev) => {
      const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
      if (next <= 1) setPos({ x: 0, y: 0 });
      return next;
    });
  };

  const toggleDoubleZoom = () => {
    setScale((prev) => {
      if (prev > 1.15) {
        setPos({ x: 0, y: 0 });
        return 1;
      }
      return 2.5;
    });
  };

  // PC: rueda del mouse
  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    zoomStep(delta);
  };

  // PC: arrastre con mouse
  const handleMouseDown = (e) => {
    if (e.button !== 0 || scale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, posX: pos.x, posY: pos.y };
  };

  const handleMouseMove = (e) => {
    if (!isDragging || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPos({ x: dragStartRef.current.posX + dx, y: dragStartRef.current.posY + dy });
  };

  const handleMouseUp = () => setIsDragging(false);

  // Móvil / táctil: pinch 2 dedos + pan 1 dedo + doble toque
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchRef.current = {
        active: true,
        startDist: getTouchDistance(e.touches[0], e.touches[1]),
        startScale: scale,
      };
      setIsDragging(false);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        toggleDoubleZoom();
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      if (scale > 1) {
        setIsDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          posX: pos.x,
          posY: pos.y,
        };
      }
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      if (pinchRef.current.startDist > 0) {
        const nextScale = clamp(
          Number((pinchRef.current.startScale * (dist / pinchRef.current.startDist)).toFixed(2)),
          MIN_SCALE,
          MAX_SCALE
        );
        setScale(nextScale);
        if (nextScale <= 1) setPos({ x: 0, y: 0 });
      }
    } else if (e.touches.length === 1 && isDragging && scale > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setPos({ x: dragStartRef.current.posX + dx, y: dragStartRef.current.posY + dy });
    }
  };

  const handleTouchEnd = (e) => {
    if (e.touches.length < 2) pinchRef.current.active = false;
    if (e.touches.length === 0) setIsDragging(false);
  };

  const displayTitle = title || product?.nombre || 'Vista de Producto';
  const displaySub = subtitle || (product?.codigo ? `Código: ${product.codigo}` : 'Pellizca, rueda del mouse o doble toque para hacer zoom');

  return ReactDOM.createPortal(
    <Backdrop onClick={onClose}>
      <TopBar onClick={(e) => e.stopPropagation()}>
        <ProductTitle>
          <strong>{displayTitle}</strong>
          <small>{displaySub}</small>
        </ProductTitle>
        <CloseBtn type="button" onClick={onClose} title="Cerrar (Esc)">
          <FaTimes size={16} />
        </CloseBtn>
      </TopBar>

      <Stage
        $zoomed={scale > 1}
        $dragging={isDragging}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={toggleDoubleZoom}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {loading ? (
          <div style={{ color: '#cbd5e1', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <Spin size={28} />
            <span style={{ fontSize: '0.86rem' }}>Cargando imagen...</span>
          </div>
        ) : src ? (
          <ZoomImage
            src={src}
            alt={displayTitle}
            draggable={false}
            style={{
              transform: `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale})`,
              transition: isDragging || pinchRef.current.active ? 'none' : 'transform 0.16s ease-out',
            }}
          />
        ) : (
          <div style={{ color: '#94a3b8', textAlign: 'center', padding: '2rem' }}>
            <FaImage size={42} style={{ opacity: 0.4, marginBottom: 8 }} />
            <div style={{ fontWeight: 700, color: '#e2e8f0' }}>Sin imagen registrada</div>
          </div>
        )}
      </Stage>

      <FloatingControls onClick={(e) => e.stopPropagation()}>
        <CtrlBtn type="button" onClick={() => zoomStep(-0.5)} disabled={scale <= MIN_SCALE} title="Alejar">
          <FaSearchMinus />
        </CtrlBtn>
        <ZoomBadge>{Math.round(scale * 100)}%</ZoomBadge>
        <CtrlBtn type="button" onClick={() => zoomStep(0.5)} disabled={scale >= MAX_SCALE} title="Acercar">
          <FaSearchPlus />
        </CtrlBtn>
        <CtrlBtn type="button" onClick={resetZoom} disabled={scale === 1 && pos.x === 0 && pos.y === 0} title="Restablecer 1x">
          <FaUndo size={12} /> 1x
        </CtrlBtn>
      </FloatingControls>
    </Backdrop>,
    document.body
  );
}
