import React, { useState, useEffect, useCallback, useMemo, useRef, useDeferredValue } from 'react';
import styled, { keyframes } from 'styled-components';
import axios from 'axios';
import { API_URL, fetchProductImage, getCachedImage, setCachedImage, clearCachedImage, fetchLocations } from '../service/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  FaPlus, FaBoxOpen, FaTags, FaTruck, FaTrash, FaEdit, FaArrowLeft, FaHistory, FaSpinner,
  FaSearch, FaTimes, FaPlusCircle, FaMinusCircle, FaExclamationTriangle,
  FaBarcode, FaFont, FaImage, FaEye, FaMapMarkerAlt
} from 'react-icons/fa';
import { rankItems } from '../utils/searchEngine';
import { useAuth } from '../context/AuthContext';
import BarcodeTicketGeneratorModal from './BarcodeTicketGeneratorModal';
import LocationManagerModal from '../components/LocationManagerModal';
import ProductLocationModal from '../components/ProductLocationModal';
import ProductImageZoomModal from '../components/ProductImageZoomModal';
import WarehouseLocationFields from '../components/WarehouseLocationFields';

/* ================================
   STYLED COMPONENTS LOCALES
================================ */
const PageWrapper = styled.div`
  padding: 20px;
  background-color: #f8fafc;
  min-height: 100vh;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  
  @media(max-width: 640px) {
    padding: 10px;
  }
`;

const CenteredMessage = styled.div`
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  height: 60vh; opacity: 0.8; font-size: 1.1rem; color: #64748b;
  text-align: center;
`;

const Spinner = styled(FaSpinner)`
  animation: ${keyframes`from {transform:rotate(0deg);} to {transform:rotate(360deg);}`} 0.8s linear infinite;
  font-size: 2.5rem; margin-bottom: 1.5rem; color: #3b82f6;
`;

const BackButton = styled(Link)`
  display: inline-flex; align-items: center; gap: 8px;
  color: #64748b; text-decoration: none; font-weight: 600; font-size: 0.95rem;
  padding: 8px 12px; margin-bottom: 1rem; border-radius: 8px;
  transition: all 0.2s;
  &:hover { color: #3b82f6; background: #eff6ff; transform: translateX(-4px); }
`;

const HeaderContainer = styled.div`
  display: flex; flex-direction: column; gap: 1rem; margin-bottom: 1.5rem;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  padding: 1rem 1.5rem;
  border-radius: 16px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
  position: sticky; top: 10px; z-index: 40;
  border: 1px solid rgba(255,255,255,0.5);
  @media(min-width: 1024px) { flex-direction: row; justify-content: space-between; align-items: center; }
`;

const Title = styled.h1`
  font-size: 1.5rem; color: #1e293b; display: flex; align-items: center; gap: 0.75rem; margin: 0; font-weight: 800;
  svg { color: #3b82f6; }
`;

const ButtonGroup = styled.div`
  display: flex; gap: 0.75rem; flex-wrap: wrap;
`;

const Button = styled.button`
  border: none;
  padding: 0.65rem 1.2rem; 
  border-radius: 99px;
  font-weight: 600; font-size: 0.9rem;
  cursor: pointer; display: flex; align-items: center; gap: 0.5rem; 
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  ${p => p.primary && `
    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: white;
    &:hover { box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3); transform: translateY(-1px); }
  `}
  ${p => p.secondary && `
    background: white; color: #475569; border: 1px solid #cbd5e1;
    &:hover { border-color: #94a3b8; background: #f8fafc; color: #1e293b; }
  `}
  ${p => p.tertiary && `
    background: transparent; color: #64748b; border: 1px dashed #cbd5e1;
    &:hover { color: #3b82f6; border-color: #3b82f6; background: #eff6ff; }
  `}
  &:active { transform: translateY(0); }
  &:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const FilterContainer = styled.div`
  display: flex; flex-direction: column; gap: 1rem; 
  background: white; padding: 1.25rem; 
  border-radius: 16px; 
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06); 
  margin-bottom: 2rem;
  border: 1px solid #e2e8f0;
  @media(min-width: 1024px) { flex-direction: row; align-items: center; }
`;

const SearchInputWrapper = styled.div`
  position: relative; flex: 1; min-width: 250px;
`;

const SearchInput = styled.input`
  width: 100%; padding: 0.75rem 1rem 0.75rem 2.8rem; 
  border: 1px solid #cbd5e1; border-radius: 12px; 
  font-size: 0.95rem; background-color: #f8fafc;
  transition: all 0.2s; outline: none;
  &:focus { border-color: #3b82f6; background: white; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1); }
`;

const FilterToggleButton = styled.button`
  width: 42px; height: 42px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: ${p => p.$active ? '#dbeafe' : '#f1f5f9'};
  color: ${p => p.$active ? '#1d4ed8' : '#64748b'};
  border: 1px solid ${p => p.$active ? '#bfdbfe' : 'transparent'};
  border-radius: 10px; cursor: pointer; transition: all 0.2s;
  &:hover { background: #e2e8f0; }
`;

const Select = styled.select`
  padding: 0.7rem 1rem; border: 1px solid #cbd5e1; border-radius: 12px; 
  background-color: #f8fafc; color: #334155; outline: none; flex: 1;
  font-size: 0.9rem; cursor: pointer; width: 100%; box-sizing: border-box;
  &:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1); background: white; }
`;

const MobileCardGrid = styled.div`
  display: grid; 
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); 
  gap: 1.5rem;
  padding-bottom: 40px;
`;

const ProductCard = styled(motion.div)`
  background: white; border-radius: 16px; 
  overflow: hidden; 
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  border: 1px solid #f1f5f9; 
  display: flex; flex-direction: column; 
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  &:hover { 
    transform: translateY(-5px); 
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
    border-color: #e2e8f0;
  }
  .image-placeholder {
    height: 180px; background: #f8fafc; 
    display: flex; align-items: center; justify-content: center; 
    position: relative; cursor: zoom-in; border-bottom: 1px solid #f1f5f9;
    img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s; }
    &:hover img { transform: scale(1.05); }
    .no-image-text { color: #cbd5e1; font-size: 3rem; }
    .overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.2); 
      display: flex; align-items: center; justify-content: center; 
      opacity: 0; transition: opacity 0.2s; color: white; font-size: 1.5rem; backdrop-filter: blur(2px); }
    &:hover .overlay { opacity: 1; }
  }
`;

const CardHeader = styled.div` padding: 1.25rem 1rem 0.5rem; `;
const CardTitle = styled.h3`
  font-size: 1.05rem;
  margin: 0;
  color: #0f172a;
  font-weight: 700;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  word-break: break-word;
`;
const CardCode = styled.div` font-size: 0.85rem; color: #64748b; font-family: monospace; letter-spacing: 0.05em; margin-top: 6px; `;

const CardBody = styled.div` padding: 0.5rem 1rem 1.25rem; display: flex; flex-wrap: wrap; gap: 0.5rem; `;
const InfoTag = styled.div`
  background: white; border: 1px solid #e2e8f0;
  padding: 6px 10px; border-radius: 8px; 
  display: flex; flex-direction: column; align-items: flex-start; flex: 1; min-width: 80px;
  span { font-size: 0.65rem; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px; }
  strong { color: #334155; font-size: 1rem; font-weight: 700; }
`;
const StockTag = styled(InfoTag)`
  background: ${p => p.$out ? '#fef2f2' : p.$low ? '#fffbeb' : '#f0fdf4'};
  border-color: ${p => p.$out ? '#fecaca' : p.$low ? '#fde68a' : '#bbf7d0'};
  strong { color: ${p => p.$out ? '#b91c1c' : p.$low ? '#b45309' : '#15803d'}; }
`;

const CardFooter = styled.div`
  margin-top: auto; padding: 1rem; background: #f8fafc; border-top: 1px solid #f1f5f9; display: flex; gap: 0.75rem;
`;

const ActionButton = styled.button`
  flex: 1; padding: 0.6rem; border-radius: 10px; border: 1px solid; cursor: pointer; 
  font-size: 0.85rem; font-weight: 600; 
  display: flex; align-items: center; justify-content: center; gap: 6px;
  transition: all 0.2s;
  &.adjust { background: white; border-color: #cbd5e1; color: #475569; 
    &:hover { background: #f1f5f9; border-color: #94a3b8; color: #1e293b; } }
  &.edit { background: #f0f9ff; border-color: #bae6fd; color: #0284c7; 
    &:hover { background: #e0f2fe; border-color: #7dd3fc; color: #0369a1; } }
  &.delete { background: #fef2f2; border-color: #fecaca; color: #ef4444; 
    &:hover { background: #fee2e2; border-color: #fca5a5; color: #dc2626; } }
  &.label { background: #f5f3ff; border-color: #ddd6fe; color: #7c3aed; 
    &:hover { background: #ede9fe; border-color: #c4b5fd; color: #6d28d9; } }
`;

/* ESTILOS MODAL (Premium) */
const ModalOverlay = styled(motion.div)`
  position: fixed; top: 0; left: 0; width: 100%; height: 100%;
  background: rgba(15, 23, 42, 0.5); z-index: 50;
  display: flex; align-items: center; justify-content: center; padding: 1.5rem 1rem;
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
  overflow-y: auto;
  box-sizing: border-box;
`;
const ModalContent = styled.div`
  background: white; width: 100%; max-width: ${p => p.$large ? '900px' : '700px'};
  border-radius: 20px; padding: 2rem 1.75rem 1.75rem;
  max-height: 90vh; overflow-y: auto; overflow-x: hidden;
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.3);
  box-sizing: border-box;
  @media(max-width: 640px) { padding: 1.5rem 1.25rem 1.25rem; border-radius: 16px; max-width: 100%; }
`;
const ProductModalShell = styled.div`
  background: white; width: 100%; max-width: ${p => p.$maxWidth || '620px'};
  border-radius: 20px;
  max-height: 90vh;
  display: flex; flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.3);
  box-sizing: border-box;
  @media(max-width: 640px) { border-radius: 16px; max-width: 100%; }
`;
const ProductModalHeader = styled.div`
  padding: 1.5rem 1.75rem 1.1rem;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  flex-shrink: 0;
  @media(max-width: 640px) { padding: 1.25rem 1.25rem 0.9rem; }
`;
const ProductModalBody = styled.div`
  padding: 1.25rem 1.75rem 1.5rem;
  overflow-y: auto; overflow-x: hidden;
  flex: 1;
  min-height: 0;
  @media(max-width: 640px) { padding: 1rem 1.25rem 1.25rem; }
`;
const ProductModalFooter = styled.div`
  display: flex; justify-content: flex-end; gap: 0.75rem;
  padding: 1rem 1.75rem 1.25rem;
  border-top: 1px solid #f1f5f9;
  background: #f8fafc;
  flex-shrink: 0;
  flex-wrap: wrap;
  @media(max-width: 640px) { padding: 0.9rem 1.25rem 1.1rem; }
`;
const ModalWarning = styled.div`
  background: #fffbeb; color: #92400e; padding: 12px 14px; border-radius: 12px;
  margin-bottom: 1.1rem; border: 1.5px solid #f59e0b; font-size: 0.85rem;
  display: flex; flex-direction: column; gap: 8px; line-height: 1.45;
`;
const ModalTitle = styled.h2`
  margin-top: 0; color: #0f172a; margin-bottom: 1.25rem; font-size: 1.35rem;
  display: flex; align-items: center; gap: 10px; font-weight: 800; letter-spacing: -0.02em;
`;
const ModalError = styled.div`
  background: #fef2f2; color: #991b1b; padding: 12px; border-radius: 10px;
  margin-bottom: 1.25rem; border: 1px solid #fecaca; font-size: 0.85rem; display: flex; gap: 8px; align-items: center;
`;
const InputGrid = styled.div`
  display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; margin-bottom: 1.25rem;
  overflow: hidden;
  & > * { min-width: 0; }
  @media(min-width: 768px) { grid-template-columns: repeat(3, 1fr); }
  @media(max-width: 640px) { grid-template-columns: 1fr; gap: 0.75rem; }
`;
const FormGroup = styled.div` display: flex; flex-direction: column; gap: 5px; min-width: 0; `;
const Label = styled.label` font-size: 0.82rem; font-weight: 600; color: #475569; `;
const Input = styled.input`
  width: 100%; box-sizing: border-box;
  padding: 9px 12px; border: 1.5px solid #e2e8f0; border-radius: 10px; font-size: 0.95rem; color: #1e293b;
  transition: all 0.2s;
  &:focus { outline: none; border-color: #6366f1; box-shadow: 0 0 0 3px rgba(99,102,241,0.1); }
  &:disabled { background: #f1f5f9; color: #94a3b8; }
`;
const ModalActions = styled.div` display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; border-top: 1px solid #f1f5f9; padding-top: 1.25rem; flex-wrap: wrap; `;
const CancelButton = styled.button`
  background: white; color: #64748b; border: 1.5px solid #e2e8f0;
  padding: 9px 18px; border-radius: 10px; font-weight: 600; cursor: pointer; font-size: 0.9rem;
  transition: all 0.2s;
  &:hover { background: #f8fafc; color: #1e293b; border-color: #cbd5e1; }
`;
const SaveButton = styled.button`
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
  color: white; border: none;
  padding: 9px 22px; border-radius: 10px; font-weight: 600; cursor: pointer; font-size: 0.9rem;
  box-shadow: 0 4px 12px rgba(99,102,241,0.25);
  transition: all 0.2s;
  &:hover { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(99,102,241,0.35); }
`;

/* ================================
   HELPER: IMAGE UPLOAD & COMPRESS
================================ */
const ImageUpload = ({ currentImage, onImageChange }) => {
  const fileInputRef = useRef(null);
  const [preview, setPreview] = useState(currentImage || null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setPreview(currentImage); }, [currentImage]);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validar tipo
    if (!file.type.startsWith('image/')) {
      alert('Solo se permiten imágenes.');
      return;
    }

    setLoading(true);
    try {
      const compressed = await compressImage(file);
      setPreview(compressed);
      onImageChange(compressed);
    } catch (err) {
      console.error(err);
      alert('Error al procesar la imagen.');
    } finally {
      setLoading(false);
    }
  };

  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 500; // Tamaño suficiente para thumbnail/preview
          const scaleSize = MAX_WIDTH / img.width;
          canvas.width = MAX_WIDTH;
          canvas.height = img.height * scaleSize;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Compresión JPEG calidad 0.7
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginBottom: '1rem', border: '1px dashed #ccc', padding: '1rem', borderRadius: '8px' }}>
      {loading ? <Spinner /> : (
        preview ? (
          <div style={{ position: 'relative', width: '120px', height: '120px' }}>
            <img src={preview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px', border: '1px solid #ddd' }} />
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setPreview(null); onImageChange(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
              style={{ position: 'absolute', top: '-8px', right: '-8px', background: '#dc3545', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <FaTimes size={12} />
            </button>
          </div>
        ) : (
          <div onClick={() => fileInputRef.current.click()} style={{ cursor: 'pointer', color: '#6c757d', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <FaImage size={32} />
            <span style={{ fontSize: '0.9rem', marginTop: '5px' }}>Subir Foto</span>
          </div>
        )
      )}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        style={{ display: 'none' }}
      />
    </div>
  );
};

const ImageViewModal = ({ isOpen, productId, imageSrc, onClose }) => {
  const [modalImg, setModalImg] = React.useState(null);
  const [loadingImg, setLoadingImg] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen) { setModalImg(null); return; }
    if (imageSrc) { setModalImg(imageSrc); return; }
    if (!productId) return;
    // La imagen aún no se ha cargado — pedirla ahora
    const token = localStorage.getItem('token');
    fetchProductImage(productId, token)
      .then(data => setModalImg(data?.imagen))
      .catch(() => setModalImg(null))
      .finally(() => setLoadingImg(false));
  }, [isOpen, productId, imageSrc]);

  if (!isOpen) return null;
  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ position: 'relative', maxWidth: '90%', maxHeight: '90vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: -15, right: -15, background: 'white', width: 30, height: 30, borderRadius: '50%', border: 'none', cursor: 'pointer', fontWeight: 'bold', zIndex: 1 }}>X</button>
        {loadingImg ? (
          <div style={{ background: 'white', borderRadius: '12px', padding: '3rem 4rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', color: '#64748b' }}>
            <Spinner />
            <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>Cargando imagen, espere por favor...</span>
          </div>
        ) : modalImg ? (
          <img src={modalImg} alt="Vista completa" style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: '8px', boxShadow: '0 5px 20px rgba(0,0,0,0.5)' }} />
        ) : (
          <div style={{ background: 'white', borderRadius: '12px', padding: '3rem 4rem', color: '#94a3b8', textAlign: 'center' }}>
            <FaImage size={48} style={{ marginBottom: '1rem' }} />
            <p style={{ margin: 0 }}>Este producto no tiene imagen.</p>
          </div>
        )}
      </motion.div>
    </ModalOverlay>
  );
};

const norm = (str) => String(str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/* ======================================================
   CACHE GLOBAL + HOOK: Lazy load de imágenes por tarjeta
   ====================================================== */
const useLazyImage = (productId) => {
  const [imgSrc, setImgSrc] = React.useState(() => {
    const cached = getCachedImage(productId);
    return (cached && cached !== 'loading' && cached !== 'none') ? cached : null;
  });
  const cardRef = React.useRef(null);

  React.useEffect(() => {
    const cached = getCachedImage(productId);
    if (cached && cached !== 'loading') {
      setImgSrc(cached !== 'none' ? cached : null);
      return;
    }
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          observer.disconnect();
          if (getCachedImage(productId) === 'loading') return;
          setCachedImage(productId, 'loading');
          const token = localStorage.getItem('token');
          fetchProductImage(productId, token).then(data => {
            const src = data?.imagen || null;
            setCachedImage(productId, src || 'none');
            if (src) setImgSrc(src);
            else setImgSrc(null);
          }).catch(() => {
            setCachedImage(productId, 'none');
            setImgSrc(null);
          });
        }
      },
      { rootMargin: '200px' } // Pre-cargar 200px antes de que sea visible
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [productId]);

  return { imgSrc, cardRef };
};

const MAX_RESULTS_SEARCH = 10000; // Aumentado para permitir filtrar todo el inventario
const ITEMS_PER_PAGE = 50;
const LARGE_LIST_CUTOFF = 500;

// ... (Rest of existing imports and constants)

/* ======================================================
   COMPONENTE: Tarjeta con imagen lazy
   ====================================================== */
const LazyProductImage = ({ product, productId, productName, onViewFull, onOpenLocation }) => {
  const { imgSrc, cardRef } = useLazyImage(productId);
  const hasLocation = Boolean(product?.id_seccion || product?.seccion_nombre || product?.id_estante || product?.estante_nombre || product?.ubicacion_nota);
  return (
    <div
      ref={cardRef}
      className="image-placeholder"
      onClick={() => onViewFull(imgSrc)}
      style={{ cursor: 'zoom-in', position: 'relative' }}
    >
      {/* Botones circulares flotantes: Ojo (Zoom) + Mapa (Ubicación en Bodega) */}
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 8,
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <button
          type="button"
          title="Ver imagen con zoom"
          onClick={(e) => {
            e.stopPropagation();
            onViewFull(imgSrc);
          }}
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            border: '1px solid #e2e8f0',
            background: 'rgba(255,255,255,0.92)',
            color: '#475569',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(15,23,42,0.14)',
          }}
        >
          <FaEye size={13} />
        </button>

        <button
          type="button"
          title={hasLocation ? `Ubicación: ${product.seccion_nombre || ''}${product.estante_nombre ? ` / ${product.estante_nombre}` : ''}` : 'Sin ubicación asignada (clic para ver/asignar)'}
          onClick={(e) => {
            e.stopPropagation();
            onOpenLocation?.(product);
          }}
          style={{
            position: 'relative',
            width: 30,
            height: 30,
            borderRadius: '50%',
            border: hasLocation ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
            background: hasLocation ? '#eff6ff' : 'rgba(255,255,255,0.88)',
            color: hasLocation ? '#2563eb' : '#94a3b8',
            opacity: hasLocation ? 1 : 0.65,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(15,23,42,0.14)',
          }}
        >
          <FaMapMarkerAlt size={13} />
          {hasLocation && (
            <span
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#16a34a',
                border: '1.5px solid #ffffff',
              }}
            />
          )}
        </button>
      </div>

      {imgSrc ? (
        <>
          <img src={imgSrc} alt={productName} />
          <div className="overlay"><FaEye /></div>
        </>
      ) : (
        <div className="no-image-text"><FaImage /></div>
      )}
    </div>
  );
};


/* ==================================
   COMPONENTES DE MODAL FALTANTES
================================== */

const AlertModal = ({ isOpen, onClose, title, message }) => {
  if (!isOpen) return null;
  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <ModalContent as="div" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px', textAlign: 'center' }}>
        <ModalTitle>{title}</ModalTitle>
        <p style={{ color: '#4a5568', marginBottom: '20px' }}>{message}</p>
        <SaveButton onClick={onClose} style={{ width: '100%' }}>Aceptar</SaveButton>
      </ModalContent>
    </ModalOverlay>
  );
};

const ConfirmDialog = ({ open, onCancel, onConfirm, title, message, confirmLabel, danger }) => {
  if (!open) return null;
  return (
    <ModalOverlay onClick={onCancel} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <ModalContent as="div" onClick={e => e.stopPropagation()} style={{ maxWidth: '450px' }}>
        <ModalTitle style={{ color: danger ? '#e53e3e' : '#2d3748' }}>{title}</ModalTitle>
        <div style={{ marginBottom: '25px', color: '#4a5568' }}>{message}</div>
        <ModalActions>
          <CancelButton onClick={onCancel}>Cancelar</CancelButton>
          <SaveButton onClick={onConfirm} style={{ background: danger ? '#e53e3e' : '#3b82f6' }}>{confirmLabel || 'Confirmar'}</SaveButton>
        </ModalActions>
      </ModalContent>
    </ModalOverlay>
  );
};

const ManagementModal = ({ title, items, onAdd, onEdit, onDelete, onClose }) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newItem.trim()) {
      await onAdd(newItem.trim());
      setNewItem('');
      setShowCreateForm(false);
    }
  };

  const startEdit = (id, currentName) => {
    setShowCreateForm(false);
    setEditingId(id);
    setEditingName(currentName || '');
  };

  const saveEdit = async (id) => {
    if (!editingName.trim()) return;
    if (onEdit) {
      await onEdit(id, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  };

  const allItems = Array.isArray(items) ? items : [];
  const list = allItems.filter(item =>
    !searchCat.trim() || (item.nombre || '').toLowerCase().includes(searchCat.toLowerCase())
  );

  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <ModalContent
        as={motion.div}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '600px', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}
      >
        {/* Cabecera limpia */}
        <div style={{ padding: '1.15rem 1.4rem', background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>
              <FaTags />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {title}
                <span style={{ fontSize: '0.74rem', fontWeight: 700, background: '#f1f5f9', color: '#475569', padding: '2px 9px', borderRadius: 99 }}>
                  {allItems.length}
                </span>
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <Button
              primary
              type="button"
              onClick={() => { setEditingId(null); setShowCreateForm(prev => !prev); }}
              style={{ padding: '0.5rem 1rem', fontSize: '0.84rem' }}
            >
              <FaPlus /> Nueva
            </Button>
            <button
              type="button"
              onClick={onClose}
              style={{ width: 36, height: 36, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* Formulario desplegable SOLO al tocar "+ Nueva" */}
        <AnimatePresence>
          {showCreateForm && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleSubmit}
              style={{ overflow: 'hidden', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', flexShrink: 0 }}
            >
              <div style={{ padding: '0.9rem 1.4rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <Input
                  value={newItem}
                  onChange={e => setNewItem(e.target.value)}
                  placeholder="Nombre de la nueva categoría..."
                  style={{ flex: 1, background: '#ffffff' }}
                  autoFocus
                  required
                />
                <SaveButton type="submit" style={{ padding: '9px 16px', whiteSpace: 'nowrap' }}>Guardar</SaveButton>
                <CancelButton type="button" onClick={() => { setShowCreateForm(false); setNewItem(''); }} style={{ padding: '9px 12px' }}>
                  Cancelar
                </CancelButton>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Buscador y Lista */}
        <div style={{ padding: '1rem 1.4rem 1.25rem', background: '#f8fafc', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ position: 'relative' }}>
            <FaSearch style={{ position: 'absolute', left: 12, top: 12, color: '#94a3b8', fontSize: '0.86rem' }} />
            <Input
              value={searchCat}
              onChange={e => setSearchCat(e.target.value)}
              placeholder="Buscar categoría..."
              style={{ paddingLeft: '2.2rem', background: '#ffffff' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {list.map((item, idx) => {
              const id = item.id_categoria || item.id_proveedor || idx;
              const nombre = item.nombre;
              const isEditing = editingId === id;

              return (
                <div
                  key={id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    background: isEditing ? '#eff6ff' : '#ffffff',
                    border: `1px solid ${isEditing ? '#93c5fd' : '#e2e8f0'}`,
                    borderRadius: '11px',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  {isEditing ? (
                    <>
                      <Input
                        value={editingName}
                        onChange={e => setEditingName(e.target.value)}
                        style={{ flex: 1, padding: '6px 10px', background: '#ffffff' }}
                        autoFocus
                      />
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <ActionButton className="edit" type="button" onClick={() => saveEdit(id)} style={{ flex: 'none', padding: '6px 12px' }}>
                          Guardar
                        </ActionButton>
                        <ActionButton className="adjust" type="button" onClick={() => setEditingId(null)} style={{ flex: 'none', padding: '6px 10px' }}>
                          Cancelar
                        </ActionButton>
                      </div>
                    </>
                  ) : (
                    <>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {nombre}
                      </span>
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <ActionButton
                          className="edit"
                          type="button"
                          onClick={() => startEdit(id, nombre)}
                          style={{ flex: 'none', padding: '6px 12px' }}
                        >
                          <FaEdit /> Editar
                        </ActionButton>
                        <ActionButton
                          className="delete"
                          type="button"
                          onClick={() => onDelete(id)}
                          style={{ flex: 'none', padding: '6px 10px' }}
                          title="Eliminar categoría"
                        >
                          <FaTrash />
                        </ActionButton>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            {list.length === 0 && (
              <p style={{ textAlign: 'center', color: '#94a3b8', padding: '1.5rem 0', margin: 0 }}>
                No se encontraron categorías.
              </p>
            )}
          </div>
        </div>
      </ModalContent>
    </ModalOverlay>
  );
};

const ProviderRowCard = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 13px;
  padding: 0.8rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  transition: all 0.16s ease;
  &:hover {
    border-color: #cbd5e1;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
  }
`;

const ProviderTopLine = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
`;

const ProviderFormSection = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const ProviderSectionLabel = styled.div`
  font-size: 0.74rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #2563eb;
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid #f1f5f9;
`;

const ProviderTwoCol = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.85rem;
  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
`;

const ProvidersManagementModal = ({ providers, onAdd, onEdit, onDelete, onClose }) => {
  const emptyForm = {
    nombre: '',
    ruc: '',
    telefono: '',
    correo: '',
    encargado_zona: '',
    telefono_encargado: '',
    zona: '',
    direccion: '',
    notas: ''
  };
  const [view, setView] = useState('list'); // 'list' | 'form' — solo muestra campos si el usuario toca Crear o Editar
  const [formData, setFormData] = useState(emptyForm);
  const [editingProviderId, setEditingProviderId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenCreate = () => {
    setEditingProviderId(null);
    setFormData(emptyForm);
    setView('form');
  };

  const handleStartEdit = (prov) => {
    setEditingProviderId(prov.id_proveedor);
    setFormData({
      nombre: prov.nombre || '',
      ruc: prov.ruc || '',
      telefono: prov.telefono || '',
      correo: prov.correo || '',
      encargado_zona: prov.encargado_zona || '',
      telefono_encargado: prov.telefono_encargado || '',
      zona: prov.zona || '',
      direccion: prov.direccion || '',
      notas: prov.notas || ''
    });
    setView('form');
  };

  const handleBackToList = () => {
    setView('list');
    setEditingProviderId(null);
    setFormData(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;
    setSaving(true);
    try {
      if (editingProviderId) {
        await onEdit(editingProviderId, formData);
      } else {
        await onAdd(formData);
      }
      handleBackToList();
    } finally {
      setSaving(false);
    }
  };

  const allProviders = Array.isArray(providers) ? providers : [];
  const filteredProviders = allProviders.filter(p => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.ruc || '').toLowerCase().includes(q) ||
      (p.encargado_zona || '').toLowerCase().includes(q) ||
      (p.zona || '').toLowerCase().includes(q) ||
      (p.telefono || '').toLowerCase().includes(q) ||
      (p.correo || '').toLowerCase().includes(q)
    );
  });

  const getInitials = (name = '') => {
    const clean = String(name).trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (clean.slice(0, 2) || 'PR').toUpperCase();
  };

  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <ModalContent
        as={motion.div}
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 14 }}
        transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: view === 'form' ? '740px' : '860px',
          width: '100%',
          padding: 0,
          overflow: 'hidden',
          borderRadius: '20px',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh'
        }}
      >
        {/* CABECERA LIMPIA Y CONTEXTUAL */}
        <div style={{ padding: '1.15rem 1.5rem', background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
            {view === 'form' ? (
              <button
                type="button"
                onClick={handleBackToList}
                style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                title="Volver al listado"
              >
                <FaArrowLeft />
              </button>
            ) : (
              <div style={{ width: 42, height: 42, borderRadius: 12, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>
                <FaTruck />
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {view === 'form'
                  ? (editingProviderId ? 'Editar Proveedor' : 'Nuevo Proveedor')
                  : 'Proveedores'}
                {view === 'list' && (
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#eff6ff', color: '#2563eb', padding: '2px 10px', borderRadius: 99 }}>
                    {allProviders.length}
                  </span>
                )}
              </h2>
              {view === 'form' && editingProviderId && (
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                  Actualizando ficha de {formData.nombre || 'proveedor'}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
            {view === 'list' && (
              <Button
                primary
                type="button"
                onClick={handleOpenCreate}
                style={{ padding: '0.55rem 1.15rem', fontSize: '0.86rem' }}
              >
                <FaPlus /> Nuevo Proveedor
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '1rem' }}
              title="Cerrar"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* CONTENIDO DINÁMICO: LISTA LIMPIA O FORMULARIO BAJO DEMANDA */}
        <AnimatePresence mode="wait">
          {view === 'list' ? (
            <motion.div
              key="providers-list-view"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.16 }}
              style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', background: '#f8fafc' }}
            >
              {/* Barra de búsqueda */}
              <div style={{ padding: '1rem 1.5rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <FaSearch style={{ position: 'absolute', left: 13, top: 12, color: '#94a3b8', fontSize: '0.9rem' }} />
                  <Input
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar por empresa, RUC, encargado de zona, teléfono o correo..."
                    style={{ paddingLeft: '2.35rem', paddingRight: searchTerm ? '2.2rem' : '12px', background: '#ffffff' }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      style={{ position: 'absolute', right: 10, top: 10, background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                    >
                      <FaTimes />
                    </button>
                  )}
                </div>
                {searchTerm && (
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>
                    {filteredProviders.length} resultado{filteredProviders.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {/* Lista limpia de proveedores */}
              <div style={{ padding: '0.25rem 1.5rem 1.35rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {filteredProviders.map((prov) => {
                  const hasDetails = Boolean(
                    prov.ruc || prov.telefono || prov.correo || prov.encargado_zona || prov.telefono_encargado || prov.zona || prov.direccion || prov.notas
                  );

                  return (
                    <ProviderRowCard key={prov.id_proveedor}>
                      <ProviderTopLine>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 10,
                              background: '#eff6ff',
                              color: '#2563eb',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: '0.82rem',
                              flexShrink: 0
                            }}
                          >
                            {getInitials(prov.nombre)}
                          </div>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.96rem', color: '#0f172a', fontWeight: 700 }}>
                                {prov.nombre}
                              </strong>
                              {prov.ruc && (
                                <span style={{ fontSize: '0.72rem', background: '#f1f5f9', color: '#334155', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                                  RUC: {prov.ruc}
                                </span>
                              )}
                              {prov.zona && (
                                <span style={{ fontSize: '0.72rem', background: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                                  {prov.zona}
                                </span>
                              )}
                            </div>

                            {hasDetails && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem', marginTop: '4px', fontSize: '0.79rem', color: '#475569' }}>
                                {prov.telefono && <span>📞 {prov.telefono}</span>}
                                {prov.correo && <span>✉️ {prov.correo}</span>}
                                {prov.encargado_zona && (
                                  <span style={{ color: '#0369a1', fontWeight: 600 }}>
                                    👤 {prov.encargado_zona}{prov.telefono_encargado ? ` · ${prov.telefono_encargado}` : ''}
                                  </span>
                                )}
                                {!prov.encargado_zona && prov.telefono_encargado && <span>📱 {prov.telefono_encargado}</span>}
                                {prov.direccion && <span>📍 {prov.direccion}</span>}
                                {prov.notas && <span>📝 {prov.notas}</span>}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Botones SIEMPRE en la misma fila a la derecha */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                          <ActionButton
                            className="edit"
                            type="button"
                            onClick={() => handleStartEdit(prov)}
                            style={{ flex: 'none', padding: '6px 13px', whiteSpace: 'nowrap' }}
                          >
                            <FaEdit /> Editar
                          </ActionButton>
                          <ActionButton
                            className="delete"
                            type="button"
                            onClick={() => onDelete(prov.id_proveedor)}
                            style={{ flex: 'none', padding: '6px 10px' }}
                            title="Eliminar proveedor"
                          >
                            <FaTrash />
                          </ActionButton>
                        </div>
                      </ProviderTopLine>
                    </ProviderRowCard>
                  );
                })}

                {filteredProviders.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: '#ffffff', borderRadius: 14, border: '1px dashed #cbd5e1', color: '#64748b' }}>
                    <FaTruck size={30} style={{ opacity: 0.35, marginBottom: 8 }} />
                    <div style={{ fontWeight: 700, color: '#334155' }}>No se encontraron proveedores</div>
                    <div style={{ fontSize: '0.82rem', marginTop: 4 }}>Prueba con otro texto o pulsa &quot;+ Nuevo Proveedor&quot;.</div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="providers-form-view"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.16 }}
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', background: '#f8fafc' }}
            >
              <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* Sección 1: Datos de Empresa */}
                <ProviderFormSection>
                  <ProviderSectionLabel>🏢 Datos de la Empresa</ProviderSectionLabel>
                  <FormGroup>
                    <Label>Nombre de Empresa / Proveedor *</Label>
                    <Input
                      name="nombre"
                      value={formData.nombre}
                      onChange={handleChange}
                      placeholder="Ej: Repuestos Del Norte S.A."
                      required
                      autoFocus
                    />
                  </FormGroup>
                  <ProviderTwoCol>
                    <FormGroup>
                      <Label>RUC / Identificación Fiscal</Label>
                      <Input name="ruc" value={formData.ruc} onChange={handleChange} placeholder="Ej: J0310000000000" />
                    </FormGroup>
                    <FormGroup>
                      <Label>Teléfonos de Empresa</Label>
                      <Input name="telefono" value={formData.telefono} onChange={handleChange} placeholder="Ej: 2222-3333 / 8888-9999" />
                    </FormGroup>
                  </ProviderTwoCol>
                  <FormGroup>
                    <Label>Correo Electrónico</Label>
                    <Input type="email" name="correo" value={formData.correo} onChange={handleChange} placeholder="ventas@proveedor.com" />
                  </FormGroup>
                </ProviderFormSection>

                {/* Sección 2: Encargado de Zona */}
                <ProviderFormSection>
                  <ProviderSectionLabel>👤 Encargado de Zona y Cobertura</ProviderSectionLabel>
                  <ProviderTwoCol>
                    <FormGroup>
                      <Label>Encargado de Zona / Agente</Label>
                      <Input name="encargado_zona" value={formData.encargado_zona} onChange={handleChange} placeholder="Nombre del encargado o vendedor" />
                    </FormGroup>
                    <FormGroup>
                      <Label>Teléfono / WhatsApp del Encargado</Label>
                      <Input name="telefono_encargado" value={formData.telefono_encargado} onChange={handleChange} placeholder="Ej: 8888-9999" />
                    </FormGroup>
                  </ProviderTwoCol>
                  <FormGroup>
                    <Label>Zona / Ruta Asignada</Label>
                    <Input name="zona" value={formData.zona} onChange={handleChange} placeholder="Ej: Zona Central / Chontales / Managua" />
                  </FormGroup>
                </ProviderFormSection>

                {/* Sección 3: Ubicación y Notas */}
                <ProviderFormSection>
                  <ProviderSectionLabel>📍 Dirección y Observaciones</ProviderSectionLabel>
                  <ProviderTwoCol>
                    <FormGroup>
                      <Label>Dirección Física</Label>
                      <Input name="direccion" value={formData.direccion} onChange={handleChange} placeholder="Dirección de oficina o bodega" />
                    </FormGroup>
                    <FormGroup>
                      <Label>Notas / Días de Visita / Crédito</Label>
                      <Input name="notas" value={formData.notas} onChange={handleChange} placeholder="Días de visita, plazo de crédito..." />
                    </FormGroup>
                  </ProviderTwoCol>
                </ProviderFormSection>
              </div>

              {/* Pie fijo siempre visible */}
              <div style={{ padding: '1rem 1.5rem', background: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexShrink: 0 }}>
                <CancelButton type="button" onClick={handleBackToList} disabled={saving}>
                  Cancelar
                </CancelButton>
                <SaveButton type="submit" disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {saving ? 'Guardando...' : editingProviderId ? <><FaEdit /> Guardar Cambios</> : <><FaPlus /> Guardar Proveedor</>}
                </SaveButton>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </ModalContent>
    </ModalOverlay>
  );
};

const StockAdjustmentModal = ({ isOpen, product, onClose, onConfirm }) => {
  const [cantidad, setCantidad] = useState('');
  const [razon, setRazon] = useState('');
  const [predefinedReason, setPredefinedReason] = useState('');

  if (!isOpen || !product) return null;

  const handlePredefinedChange = (e) => {
    const val = e.target.value;
    setPredefinedReason(val);
    if (val) setRazon(val);
    else setRazon('');
  };

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContent onClick={e => e.stopPropagation()} style={{ maxWidth: '400px' }}>
        <ModalTitle>Ajustar Stock: {product.nombre}</ModalTitle>
        <div style={{ marginBottom: '15px' }}>
          <p><strong>Stock Actual:</strong> {product.existencia}</p>
        </div>
        <FormGroup style={{ marginBottom: '15px' }}>
          <Label>Cantidad (Positivo para agregar, Negativo para restar)</Label>
          <Input
            type="number"
            value={cantidad}
            onChange={e => setCantidad(e.target.value)}
            placeholder="Ej: 10 o -5"
            autoFocus
          />
        </FormGroup>
        <FormGroup style={{ marginBottom: '10px' }}>
          <Label>Razón (Seleccionar)</Label>
          <Select value={predefinedReason} onChange={handlePredefinedChange}>
            <option value="">-- Escribir manualmente --</option>
            <option value="Compra">Compra / Resurtido</option>
            <option value="Ajuste Inventario">Ajuste de Inventario</option>
            <option value="Devolución">Devolución Cliente</option>
            <option value="Dañado">Producto Dañado/Merma</option>
            <option value="Uso Interno">Uso Interno</option>
          </Select>
        </FormGroup>
        <FormGroup style={{ marginBottom: '20px' }}>
          <Label>Razón (Manual)</Label>
          <Input
            type="text"
            value={razon}
            onChange={e => { setRazon(e.target.value); setPredefinedReason(''); }}
            placeholder="Especifique el motivo..."
          />
        </FormGroup>
        <ModalActions>
          <CancelButton onClick={onClose}>Cancelar</CancelButton>
          <SaveButton onClick={() => {
            const val = parseInt(cantidad, 10);
            if (!isNaN(val) && val !== 0 && razon.trim()) {
              onConfirm(product, val, razon);
            } else {
              alert('Debe ingresar una cantidad válida y una razón.');
            }
          }}>Aplicar Ajuste</SaveButton>
        </ModalActions>
      </ModalContent>
    </ModalOverlay>
  );
};

const InventoryHistoryModal = ({ onClose }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // New Filter States
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');

      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (searchQuery) params.append('search', searchQuery);

      const res = await axios.get(`/api/products/inventory/history?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHistory(Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.history) ? res.data.history : []));
    } catch (err) {
      console.error(err);
      setError('No se pudo cargar el historial.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, searchQuery]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
  };

  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <ModalContent onClick={e => e.stopPropagation()} $large>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <ModalTitle style={{ margin: 0 }}><FaHistory /> Historial de Movimientos</ModalTitle>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer' }}><FaTimes /></button>
        </div>

        {/* --- Filtros --- */}
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem',
          background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0'
        }}>
          <FormGroup style={{ flex: '1 1 200px' }}>
            <Label>Buscar por Código/Nombre</Label>
            <div style={{ position: 'relative' }}>
              <FaSearch style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <Input
                type="text"
                placeholder="Buscar..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '32px' }}
              />
            </div>
          </FormGroup>
          <FormGroup style={{ flex: '1 1 150px' }}>
            <Label>Fecha Inicio</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </FormGroup>
          <FormGroup style={{ flex: '1 1 150px' }}>
            <Label>Fecha Fin</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </FormGroup>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
            <SaveButton type="button" onClick={fetchHistory} style={{ height: '42px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FaSearch /> Filtrar
            </SaveButton>
            <CancelButton type="button" onClick={handleResetFilters} style={{ height: '42px' }}>
              Limpiar
            </CancelButton>
          </div>
        </div>
        {/* --- Fin Filtros --- */}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}><Spinner /></div>
        ) : error ? (
          <div style={{ color: 'red', textAlign: 'center' }}>{error}</div>
        ) : (
          <div style={{ overflowX: 'auto', maxHeight: '400px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                <tr style={{ background: '#f7fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>Fecha</th>
                  <th style={{ padding: '10px' }}>Producto</th>
                  <th style={{ padding: '10px' }}>Movimiento</th>
                  <th style={{ padding: '10px' }}>Detalles</th>
                  <th style={{ padding: '10px' }}>Usuario</th>
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(history) ? history : []).map((h) => (
                  <tr key={h.id_movimiento} style={{ borderBottom: '1px solid #edf2f7' }}>
                    <td style={{ padding: '10px' }}>{new Date(h.fecha).toLocaleString()}</td>
                    <td style={{ padding: '10px', fontWeight: '600' }}>{h.nombre_producto || h.codigo_producto || 'N/A'}</td>
                    <td style={{ padding: '10px' }}>
                      <span style={{
                        padding: '2px 6px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold',
                        background: h.tipo_movimiento === 'VENTA' ? '#c6f6d5' : h.tipo_movimiento === 'CREACION' ? '#bee3f8' : '#fed7d7',
                        color: h.tipo_movimiento === 'VENTA' ? '#22543d' : h.tipo_movimiento === 'CREACION' ? '#2b6cb0' : '#822727'
                      }}>
                        {h.tipo_movimiento}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: '#4a5568' }}>{h.detalles}</td>
                    <td style={{ padding: '10px', color: '#718096' }}>{h.nombre_usuario || 'Sistema'}</td>
                  </tr>
                ))}
                {(!Array.isArray(history) || history.length === 0) && (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>No hay movimientos registrados para estos filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <ModalActions>
          <CancelButton onClick={onClose}>Cerrar</CancelButton>
        </ModalActions>
      </ModalContent>
    </ModalOverlay>
  );
};

/* ==================================
  MODAL DE CREACIÓN ACTUALIZADO
================================== */
const CreateProductModal = ({ isOpen, onClose, onSave, categories, providers, locations, onLocationsReload, allProductsRaw }) => {
  const [formData, setFormData] = useState({
    codigo: '', nombre: '', costo: '', venta: '', mayoreo: '', id_categoria: '',
    existencia: '', minimo: '', maximo: '', tipo_venta: 'Unidad', id_proveedor: '', descripcion: '', imagen: null,
    id_seccion: '', id_estante: '', ubicacion_nota: ''
  });
  const [profitPercentage, setProfitPercentage] = useState('');
  const [modalError, setModalError] = useState('');
  const [confirmMayoreoLoss, setConfirmMayoreoLoss] = useState(false);

  const costNum = parseFloat(formData.costo);
  const mayoreoNum = parseFloat(formData.mayoreo);
  const isMayoreoBelowCost = !isNaN(costNum) && costNum > 0 && !isNaN(mayoreoNum) && mayoreoNum > 0 && mayoreoNum < costNum;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const next = { ...formData, [name]: value };
    if (name === 'costo' || name === 'venta') {
      const cost = parseFloat(next.costo);
      const price = parseFloat(next.venta);
      setProfitPercentage(cost > 0 && price > 0 ? (((price - cost) / cost * 100).toFixed(2)) : '');
    }
    if (name === 'costo' || name === 'mayoreo') {
      setConfirmMayoreoLoss(false);
    }
    setFormData(next);
    setModalError('');
  };

  const handleImageChange = (base64) => setFormData(prev => ({ ...prev, imagen: base64 }));

  const handlePercentageChange = (e) => {
    const percentage = e.target.value;
    setProfitPercentage(percentage);
    const cost = parseFloat(formData.costo);
    if (cost > 0 && percentage) {
      setFormData(prev => ({ ...prev, venta: (cost * (1 + parseFloat(percentage) / 100)).toFixed(2) }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setModalError('');
    const f = formData;

    const requiredFields = ['codigo', 'nombre', 'costo', 'venta', 'existencia'];
    if (requiredFields.some(field => !f[field] || !String(f[field]).trim())) {
      setModalError('Código, Nombre, Costo, Venta y Existencia son obligatorios.');
      return;
    }

    const cost = parseFloat(f.costo), price = parseFloat(f.venta), wholesale = f.mayoreo ? parseFloat(f.mayoreo) : null;
    const stock = parseInt(f.existencia, 10);
    if ([cost, price, stock].some(isNaN)) { setModalError('Costo, Venta y Existencia deben ser números válidos.'); return; }
    if (f.mayoreo && isNaN(wholesale)) { setModalError('Precio Mayoreo debe ser un número válido o estar vacío.'); return; }
    if (cost < 0 || price < 0 || stock < 0) { setModalError('Precios y cantidades no pueden ser negativos.'); return; }
    if (price < cost) { setModalError('El precio de venta no puede ser menor que el costo.'); return; }
    if (wholesale !== null && wholesale > 0 && wholesale < cost && !confirmMayoreoLoss) {
      setModalError(`⚠️ El Precio Mayoreo (C$ ${wholesale.toFixed(2)}) es menor que el Costo (C$ ${cost.toFixed(2)}). Marca la casilla de confirmación si realmente deseas guardar con pérdida.`);
      return;
    }

    const rawList = Array.isArray(allProductsRaw) ? allProductsRaw : [];
    const duplicate = rawList.find(p =>
      (p.codigo?.toLowerCase() === f.codigo.trim().toLowerCase() || p.nombre?.toLowerCase() === f.nombre.trim().toLowerCase())
    );
    if (duplicate) {
      if ((duplicate.codigo || '').toLowerCase() === f.codigo.trim().toLowerCase()) setModalError(`Ya existe un producto con el código "${f.codigo}".`);
      else setModalError(`Ya existe un producto con el nombre "${f.nombre}".`);
      return;
    }

    onSave({
      ...f,
      mayoreo: f.mayoreo || null, minimo: f.minimo || null, maximo: f.maximo || null,
      id_categoria: f.id_categoria || null, id_proveedor: f.id_proveedor || null,
      id_seccion: f.id_seccion || null, id_estante: f.id_estante || null,
      ubicacion_nota: f.ubicacion_nota || null,
      confirmar_perdida_mayoreo: confirmMayoreoLoss
    });
  };

  if (!isOpen) return null;

  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} style={{ width: '100%', maxWidth: '700px', margin: 'auto' }}>
        <ProductModalShell $maxWidth="700px" onClick={(e) => e.stopPropagation()}>
          <ProductModalHeader>
            <ModalTitle style={{ marginBottom: 0 }}>Crear Nuevo Producto</ModalTitle>
            <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
              <FaTimes />
            </button>
          </ProductModalHeader>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <ProductModalBody>
              {modalError && <ModalError><FaExclamationTriangle style={{ flexShrink: 0 }} /> {modalError}</ModalError>}
              {isMayoreoBelowCost && (
                <ModalWarning>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 700 }}>
                    <FaExclamationTriangle style={{ marginTop: 2, flexShrink: 0, color: '#d97706' }} />
                    <span>
                      Advertencia de venta con pérdida: El Precio Mayoreo (C$ {mayoreoNum.toFixed(2)}) es menor al Costo (C$ {costNum.toFixed(2)}). Pérdida estimada: C$ {(costNum - mayoreoNum).toFixed(2)} por unidad.
                    </span>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, color: '#78350f' }}>
                    <input
                      type="checkbox"
                      checked={confirmMayoreoLoss}
                      onChange={(e) => { setConfirmMayoreoLoss(e.target.checked); setModalError(''); }}
                    />
                    Confirmo que revisé el monto y deseo guardar este Precio Mayoreo por debajo del costo
                  </label>
                </ModalWarning>
              )}

              {/* Image Upload Section */}
              <ImageUpload currentImage={formData.imagen} onImageChange={handleImageChange} />

              <InputGrid>
                <FormGroup><Label>Código</Label><Input name="codigo" value={formData.codigo} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>Nombre</Label><Input name="nombre" value={formData.nombre} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>Costo (C$)</Label><Input type="number" step="0.01" name="costo" value={formData.costo} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>% Ganancia</Label><Input type="number" step="0.01" value={profitPercentage} onChange={handlePercentageChange} placeholder="ej: 50" /></FormGroup>
                <FormGroup><Label>Precio Venta (C$)</Label><Input type="number" step="0.01" name="venta" value={formData.venta} onChange={handleInputChange} required /></FormGroup>
                <FormGroup>
                  <Label>Precio Mayoreo (C$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    name="mayoreo"
                    value={formData.mayoreo}
                    onChange={handleInputChange}
                    style={isMayoreoBelowCost ? { borderColor: '#f59e0b', backgroundColor: '#fffbeb' } : undefined}
                  />
                </FormGroup>
                <FormGroup><Label>Existencia Inicial</Label><Input type="number" inputMode="numeric" pattern="[0-9]*" name="existencia" value={formData.existencia} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>Stock Mínimo</Label><Input type="number" inputMode="numeric" pattern="[0-9]*" name="minimo" value={formData.minimo} onChange={handleInputChange} /></FormGroup>
                <FormGroup><Label>Stock Máximo</Label><Input type="number" inputMode="numeric" pattern="[0-9]*" name="maximo" value={formData.maximo} onChange={handleInputChange} /></FormGroup>
                <FormGroup><Label>Descripción</Label><Input name="descripcion" value={formData.descripcion} onChange={handleInputChange} placeholder="Detalles del producto" /></FormGroup>
                <FormGroup><Label>Categoría</Label><Select name="id_categoria" value={formData.id_categoria} onChange={handleInputChange}><option value="">-- Sin Categoría --</option>{(Array.isArray(categories) ? categories : []).map(c => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}</Select></FormGroup>
                <FormGroup><Label>Proveedor</Label><Select name="id_proveedor" value={formData.id_proveedor} onChange={handleInputChange}><option value="">-- Sin Proveedor --</option>{(Array.isArray(providers) ? providers : []).map(p => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}</Select></FormGroup>
                <FormGroup><Label>Tipo de Venta</Label><Select name="tipo_venta" value={formData.tipo_venta} onChange={handleInputChange}><option value="Unidad">Unidad</option><option value="Juego">Juego</option><option value="Kit">Kit</option></Select></FormGroup>
              </InputGrid>

              <WarehouseLocationFields
                locations={locations}
                idSeccion={formData.id_seccion}
                idEstante={formData.id_estante}
                ubicacionNota={formData.ubicacion_nota}
                onChangeSeccion={(val) => setFormData((prev) => ({ ...prev, id_seccion: val }))}
                onChangeEstante={(val) => setFormData((prev) => ({ ...prev, id_estante: val }))}
                onChangeNota={(val) => setFormData((prev) => ({ ...prev, ubicacion_nota: val }))}
                onLocationsReload={onLocationsReload}
              />
            </ProductModalBody>
            <ProductModalFooter>
              <CancelButton type="button" onClick={onClose}>Cancelar</CancelButton>
              <SaveButton type="submit">Crear Producto</SaveButton>
            </ProductModalFooter>
          </form>
        </ProductModalShell>
      </motion.div>
    </ModalOverlay>
  );
};

/* ================================
  MODAL DE EDICIÓN ACTUALIZADO
================================ */
const EditProductModal = ({ isOpen, onClose, onSave, productToEdit, categories, providers, locations, onLocationsReload, allProductsRaw }) => {
  const [formData, setFormData] = useState({});
  const [profitPercentage, setProfitPercentage] = useState('');
  const [modalError, setModalError] = useState('');
  const [confirmMayoreoLoss, setConfirmMayoreoLoss] = useState(false);

  useEffect(() => {
    if (productToEdit) {
      setFormData({
        ...productToEdit,
        mayoreo: productToEdit.mayoreo ?? '',
        minimo: productToEdit.minimo ?? '',
        maximo: productToEdit.maximo ?? '',
        id_categoria: productToEdit.id_categoria ?? '',
        id_proveedor: productToEdit.id_proveedor ?? '',
        id_seccion: productToEdit.id_seccion ?? '',
        id_estante: productToEdit.id_estante ?? '',
        ubicacion_nota: productToEdit.ubicacion_nota ?? '',
        descripcion: productToEdit.descripcion ?? '',
        imagen: productToEdit.imagen ?? null
      });
      const cost = parseFloat(productToEdit.costo);
      const price = parseFloat(productToEdit.venta);
      setProfitPercentage(cost > 0 && price > 0 ? (((price - cost) / cost * 100).toFixed(2)) : '');
      setModalError('');
      setConfirmMayoreoLoss(false);
    }
  }, [productToEdit]);

  const costNum = parseFloat(formData.costo);
  const mayoreoNum = parseFloat(formData.mayoreo);
  const isMayoreoBelowCost = !isNaN(costNum) && costNum > 0 && !isNaN(mayoreoNum) && mayoreoNum > 0 && mayoreoNum < costNum;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'existencia') return;
    const next = { ...formData, [name]: value };
    if (name === 'costo' || name === 'venta') {
      const cost = parseFloat(next.costo);
      const price = parseFloat(next.venta);
      setProfitPercentage(cost > 0 && price > 0 ? (((price - cost) / cost * 100).toFixed(2)) : '');
    }
    if (name === 'costo' || name === 'mayoreo') {
      setConfirmMayoreoLoss(false);
    }
    setFormData(next);
    setModalError('');
  };

  const handleImageChange = (base64) => setFormData(prev => ({ ...prev, imagen: base64 }));

  const handlePercentageChange = (e) => {
    const percentage = e.target.value;
    setProfitPercentage(percentage);
    const cost = parseFloat(formData.costo);
    if (cost > 0 && percentage) {
      setFormData(prev => ({ ...prev, venta: (cost * (1 + parseFloat(percentage) / 100)).toFixed(2) }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setModalError('');
    const f = formData;

    if (!f.codigo || !f.nombre || !f.costo || !f.venta) { setModalError('Código, Nombre, Costo y Venta son obligatorios.'); return; }
    const cost = parseFloat(f.costo);
    const price = parseFloat(f.venta);
    const wholesale = f.mayoreo !== '' && f.mayoreo !== null && f.mayoreo !== undefined ? parseFloat(f.mayoreo) : null;

    if (price < cost) { setModalError('El precio de venta no puede ser menor que el costo.'); return; }
    if (wholesale !== null && !isNaN(wholesale) && wholesale > 0 && wholesale < cost && !confirmMayoreoLoss) {
      setModalError(`⚠️ El Precio Mayoreo (C$ ${wholesale.toFixed(2)}) es menor que el Costo (C$ ${cost.toFixed(2)}). Marca la casilla de confirmación si realmente deseas guardar con pérdida.`);
      return;
    }

    const duplicate = allProductsRaw.find(p =>
      (p.id_producto !== productToEdit.id_producto) &&
      (p.codigo?.toLowerCase() === f.codigo.trim().toLowerCase() || p.nombre?.toLowerCase() === f.nombre.trim().toLowerCase())
    );
    if (duplicate) { setModalError(`Ya existe otro producto con ese código o nombre.`); return; }

    const { existencia, __fmt, q, qStarts, ...cleanFields } = f;
    const payload = {
      ...cleanFields,
      mayoreo: f.mayoreo || null,
      mayorista: f.catalogo_mayorista ? (f.mayorista || null) : null,
      sync_mayorista: true,
      confirmar_perdida_mayoreo: confirmMayoreoLoss,
      minimo: f.minimo || null,
      maximo: f.maximo || null,
      id_categoria: f.id_categoria || null,
      id_proveedor: f.id_proveedor || null,
      id_seccion: f.id_seccion || null,
      id_estante: f.id_estante || null,
      ubicacion_nota: f.ubicacion_nota || null
    };
    onSave(payload, productToEdit.id_producto);
  };

  if (!isOpen || !productToEdit) return null;

  return (
    <ModalOverlay onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} style={{ width: '100%', maxWidth: '620px', margin: 'auto' }}>
        <ProductModalShell $maxWidth="620px" onClick={(e) => e.stopPropagation()}>
          <ProductModalHeader>
            <ModalTitle style={{ marginBottom: 0 }}>Editar Producto</ModalTitle>
            <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
              <FaTimes />
            </button>
          </ProductModalHeader>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <ProductModalBody>
              {modalError && <ModalError><FaExclamationTriangle style={{ flexShrink: 0 }} /> {modalError}</ModalError>}
              {isMayoreoBelowCost && (
                <ModalWarning>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 700 }}>
                    <FaExclamationTriangle style={{ marginTop: 2, flexShrink: 0, color: '#d97706' }} />
                    <span>
                      Advertencia de venta con pérdida: El Precio Mayoreo (C$ {mayoreoNum.toFixed(2)}) es menor al Costo (C$ {costNum.toFixed(2)}). Pérdida estimada: C$ {(costNum - mayoreoNum).toFixed(2)} por unidad.
                    </span>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, color: '#78350f' }}>
                    <input
                      type="checkbox"
                      checked={confirmMayoreoLoss}
                      onChange={(e) => { setConfirmMayoreoLoss(e.target.checked); setModalError(''); }}
                    />
                    Confirmo que revisé el monto y deseo guardar este Precio Mayoreo por debajo del costo
                  </label>
                </ModalWarning>
              )}

              {/* Image Upload Section */}
              <ImageUpload currentImage={formData.imagen} onImageChange={handleImageChange} />

              <InputGrid>
                <FormGroup><Label>Código</Label><Input name="codigo" value={formData.codigo || ''} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>Nombre</Label><Input name="nombre" value={formData.nombre || ''} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>Costo (C$)</Label><Input type="number" step="0.01" name="costo" value={formData.costo || ''} onChange={handleInputChange} required /></FormGroup>
                <FormGroup><Label>% Ganancia</Label><Input type="number" step="0.01" value={profitPercentage || ''} onChange={handlePercentageChange} placeholder="ej: 50" /></FormGroup>
                <FormGroup><Label>Precio Venta (C$)</Label><Input type="number" step="0.01" name="venta" value={formData.venta || ''} onChange={handleInputChange} required /></FormGroup>
                <FormGroup>
                  <Label>Precio Mayoreo (C$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    name="mayoreo"
                    value={formData.mayoreo || ''}
                    onChange={handleInputChange}
                    style={isMayoreoBelowCost ? { borderColor: '#f59e0b', backgroundColor: '#fffbeb' } : undefined}
                  />
                </FormGroup>
                <FormGroup><Label>Existencia</Label><Input name="existencia" value={formData.existencia || ''} disabled style={{ backgroundColor: '#f0f0f0' }} /><small style={{ marginTop: '5px', color: '#dc3545', fontWeight: 'bold' }}>¡Ajustar solo con el botón de stock!</small></FormGroup>
                <FormGroup><Label>Stock Mínimo</Label><Input type="number" inputMode="numeric" pattern="[0-9]*" name="minimo" value={formData.minimo || ''} onChange={handleInputChange} /></FormGroup>
                <FormGroup><Label>Stock Máximo</Label><Input type="number" inputMode="numeric" pattern="[0-9]*" name="maximo" value={formData.maximo || ''} onChange={handleInputChange} /></FormGroup>
                <FormGroup><Label>Descripción</Label><Input name="descripcion" value={formData.descripcion || ''} onChange={handleInputChange} placeholder="Detalles del producto" /></FormGroup>
                <FormGroup><Label>Categoría</Label><Select name="id_categoria" value={formData.id_categoria || ''} onChange={handleInputChange}><option value="">-- Sin Categoría --</option>{(Array.isArray(categories) ? categories : []).map(c => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}</Select></FormGroup>
                <FormGroup><Label>Proveedor</Label><Select name="id_proveedor" value={formData.id_proveedor || ''} onChange={handleInputChange}><option value="">-- Sin Proveedor --</option>{(Array.isArray(providers) ? providers : []).map(p => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}</Select></FormGroup>
                <FormGroup><Label>Tipo de Venta</Label><Select name="tipo_venta" value={formData.tipo_venta || 'Unidad'} onChange={handleInputChange}><option value="Unidad">Unidad</option><option value="Juego">Juego</option><option value="Kit">Kit</option></Select></FormGroup>
              </InputGrid>

              <WarehouseLocationFields
                locations={locations}
                idSeccion={formData.id_seccion}
                idEstante={formData.id_estante}
                ubicacionNota={formData.ubicacion_nota}
                onChangeSeccion={(val) => setFormData((prev) => ({ ...prev, id_seccion: val }))}
                onChangeEstante={(val) => setFormData((prev) => ({ ...prev, id_estante: val }))}
                onChangeNota={(val) => setFormData((prev) => ({ ...prev, ubicacion_nota: val }))}
                onLocationsReload={onLocationsReload}
              />
            </ProductModalBody>
            <ProductModalFooter>
              <CancelButton type="button" onClick={onClose}>Cancelar</CancelButton>
              <SaveButton type="submit">Guardar Cambios</SaveButton>
            </ProductModalFooter>
          </form>
        </ProductModalShell>
      </motion.div>
    </ModalOverlay>
  );
};


/* ==================================
  COMPONENTE PRINCIPAL: InventoryManagement
===================================== */
const InventoryManagement = () => {
  const { globalReservations, socket, hasPermission, requireActionPermission, refreshProducts } = useAuth();
  const canCreate = hasPermission('inventario.crear');
  const canEdit = hasPermission('inventario.editar');
  const canDelete = hasPermission('inventario.eliminar');
  const canViewCosts = hasPermission('inventario.ver_costos');
  const canBarcodes = hasPermission('inventario.codigos_barra');
  const [allProductsRaw, setAllProductsRaw] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchType, setSearchType] = useState('description');
  const [sortBy, setSortBy] = useState('name-asc');
  const deferredSearch = useDeferredValue(searchTerm);
  const searchRef = useRef(null);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterProvider, setFilterProvider] = useState('');
  const [locations, setLocations] = useState([]);
  const [filterSection, setFilterSection] = useState('');
  const [filterShelf, setFilterShelf] = useState('');
  const [isLocationManagerOpen, setIsLocationManagerOpen] = useState(false);
  const [locationModalProduct, setLocationModalProduct] = useState(null);
  const [error, setError] = useState(null);

  // Sonidos de retroalimentación
  const audioSuccess = useMemo(() => new Audio('/sounds/success.mp3'), []);
  const audioError = useMemo(() => new Audio('/sounds/error.mp3'), []);

  // Estados para los modales
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isProviderModalOpen, setIsProviderModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [initialBarcodeProduct, setInitialBarcodeProduct] = useState(null);
  const [adjustmentModal, setAdjustmentModal] = useState({ isOpen: false, product: null });
  const [alert, setAlert] = useState({ isOpen: false, title: '', message: '' });
  const [archivePrompt, setArchivePrompt] = useState({ open: false, product: null, detail: null });
  const [currentPage, setCurrentPage] = useState(1);
  const [viewImage, setViewImage] = useState({ isOpen: false, imageUrl: null });

  // Resetear a página 1 cuando cambian filtros o búsqueda
  useEffect(() => {
    setCurrentPage(1);
  }, [deferredSearch, filterCategory, filterProvider, filterSection, filterShelf, searchType, sortBy]);

  // Scroll al inicio cuando cambia la página
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  const showAlert = useCallback(({ title, message, type }) => setAlert({ isOpen: true, title, message, type }), []);
  const closeAlert = () => setAlert({ isOpen: false });

  const fetchProductList = useCallback(async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get(`${API_URL}/products`, { headers: { Authorization: `Bearer ${token}` } });
    const data = res.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.products)) return data.products;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && Array.isArray(data.items)) return data.items;
    if (data && (data.msg || data.message || data.error)) {
      throw new Error(data.msg || data.message || data.error);
    }
    return [];
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const token = localStorage.getItem('token');
      const [full, cats, provs, locs] = await Promise.all([
        fetchProductList(),
        axios.get(`${API_URL}/categories`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API_URL}/providers`, { headers: { Authorization: `Bearer ${token}` } }),
        fetchLocations(token).catch(() => [])
      ]);

      const rawList = Array.isArray(full) ? full : [];
      setAllProductsRaw(rawList);

      const indexed = rawList.map(p => {
        if (!p || typeof p !== 'object') return null;
        const nombre = p.nombre ?? '';
        const codigo = p.codigo ?? '';
        const descripcion = p.descripcion ?? '';
        const q = `${norm(nombre)}|${norm(codigo)}|${norm(descripcion)}`;
        const qStarts = [norm(nombre), norm(codigo)];
        const costoNum = Number(p.costo || 0);
        const ventaNum = Number(p.venta || 0);
        const mayoreoNum = Number(p.mayoreo || 0);
        const existenciaNum = Number(p.existencia || 0);
        return {
          ...p,
          __fmt: {
            costo: `C$${costoNum.toFixed(2)}`,
            venta: `C$${ventaNum.toFixed(2)}`,
            mayoreo: mayoreoNum > 0 ? `C$${mayoreoNum.toFixed(2)}` : null,
            costoTotal: `C$${(costoNum * existenciaNum).toFixed(2)}`
          },
          q,
          qStarts
        };
      }).filter(Boolean);

      setAllProducts(indexed);
      setCategories(Array.isArray(cats?.data) ? cats.data : (Array.isArray(cats?.data?.categories) ? cats.data.categories : []));
      setProviders(Array.isArray(provs?.data) ? provs.data : (Array.isArray(provs?.data?.providers) ? provs.data.providers : []));
      setLocations(Array.isArray(locs) ? locs : []);
      setError(null);
    } catch (e) {
      console.error('InventoryManagement fetchData error:', e);
      if (e?.response?.status === 401 || e?.response?.status === 403) {
        setError('Tu sesión ha expirado o no es válida. Por favor inicia sesión nuevamente.');
      } else {
        let errMsg = e?.response?.data?.msg || e?.response?.data?.message || e?.message;
        if (!errMsg || typeof errMsg !== 'string' || errMsg.includes('is not a function') || errMsg.includes('Cannot read properties') || errMsg.includes('undefined')) {
          errMsg = 'Error al cargar los datos del inventario. Por favor, verifica tu conexión e intenta de nuevo.';
        }
        setError(errMsg);
      }
    } finally {
      setInitialLoadComplete(true);
    }
  }, [fetchProductList]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Sincronización en tiempo real vía socket
  useEffect(() => {
    if (!socket) return;
    const handleSync = (payload) => {
      if (payload?.location && (payload?.id || payload?.location?.id_producto)) {
        const targetId = Number(payload.id || payload.location.id_producto);
        const loc = payload.location;
        const applyPatch = (list) => (Array.isArray(list) ? list : []).map(p => (
          Number(p.id_producto) === targetId
            ? {
                ...p,
                id_seccion: loc.id_seccion ?? null,
                seccion_nombre: loc.seccion_nombre ?? null,
                id_estante: loc.id_estante ?? null,
                estante_nombre: loc.estante_nombre ?? null,
                ubicacion_nota: loc.ubicacion_nota ?? null,
              }
            : p
        ));
        setAllProducts(applyPatch);
        setAllProductsRaw(applyPatch);
        return;
      }
      fetchData();
    };
    socket.on('inventory_update', handleSync);
    socket.on('products:update', handleSync);
    socket.on('locations:update', () => fetchData());
    return () => {
      socket.off('inventory_update', handleSync);
      socket.off('products:update', handleSync);
      socket.off('locations:update');
    };
  }, [socket, fetchData]);

  const { filtered, totalFilteredCount } = useMemo(() => {
    const isCodeSearch = searchType === 'code';
    const cat = String(filterCategory || '');
    const prov = String(filterProvider || '');

    let items = Array.isArray(allProducts) ? allProducts : [];
    if (cat) items = items.filter(p => String(p.id_categoria) === cat);
    if (prov) items = items.filter(p => String(p.id_proveedor) === prov);
    if (filterSection === 'unassigned') {
      items = items.filter(p => !p.id_seccion && !p.id_estante);
    } else if (filterSection) {
      items = items.filter(p => String(p.id_seccion || '') === String(filterSection));
    }
    if (filterShelf) {
      items = items.filter(p => String(p.id_estante || '') === String(filterShelf));
    }

    // Usamos el motor de búsqueda avanzado
    let results = rankItems(items, deferredSearch, isCodeSearch ? ['codigo', 'codigo_barras'] : ['nombre', 'codigo', 'descripcion'], {
      strict: isCodeSearch
    });

    // Si NO hay término de búsqueda, aplicamos el ordenamiento manual solicitado
    // Si HAY término, rankItems ya devolvió el orden por relevancia
    if (!deferredSearch) {
      results.sort((a, b) => {
        switch (sortBy) {
          case 'name-asc':
            return (a.nombre || '').localeCompare(b.nombre || '');
          case 'name-desc':
            return (b.nombre || '').localeCompare(a.nombre || '');
          case 'stock-asc':
            return (a.existencia || 0) - (b.existencia || 0);
          case 'stock-desc':
            return (b.existencia || 0) - (a.existencia || 0);
          case 'price-asc':
            return (a.venta || 0) - (b.venta || 0);
          case 'price-desc':
            return (b.venta || 0) - (a.venta || 0);
          default:
            return 0;
        }
      });
    }

    // Paginación
    const totalCount = results.length;
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const paginatedResults = results.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    return {
      filtered: paginatedResults,
      totalFilteredCount: totalCount
    };
  }, [allProducts, deferredSearch, filterCategory, filterProvider, filterSection, filterShelf, currentPage, searchType, sortBy]);

  // Handlers para abrir modales
  const openCreateModal = () => setIsCreateModalOpen(true);
  const openEditModal = async (product) => {
    // Intentar cargar la imagen desde el caché o fetch si aún no ha cargado
    let imagen = null;
    const cached = getCachedImage(product.id_producto);
    if (cached && cached !== 'loading' && cached !== 'none') {
      imagen = cached;
    } else if (cached !== 'none') {
      // No intentar fetch si ya sabemos que no tiene imagen
      try {
        const token = localStorage.getItem('token');
        const data = await fetchProductImage(product.id_producto, token);
        imagen = data?.imagen || null;
        setCachedImage(product.id_producto, imagen || 'none');
      } catch { /* sin imagen */ }
    }
    setProductToEdit({ ...product, imagen });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (product) => {
    setProductToDelete(product);
    setIsDeleteModalOpen(true);
  };

  // Handlers de Lógica (API calls)
  const handleCreateProduct = async (payload) => {
    try {
      console.log('CLIENT SENDING CREATE PAYLOAD:', { ...payload, imagenLength: payload.imagen ? payload.imagen.length : 'NULL' });
      const token = localStorage.getItem('token');
      await axios.post(`${API_URL}/products`, payload, { headers: { Authorization: `Bearer ${token}` } });
      setIsCreateModalOpen(false);
      audioSuccess.currentTime = 0;
      audioSuccess.play().catch(e => console.warn(e));
      showAlert({ title: '✅ Éxito', message: 'Producto creado correctamente.' });
      await Promise.all([fetchData(), refreshProducts?.()]);
    } catch (err) {
      console.error('CLIENT CREATE ERROR:', err);
      audioError.currentTime = 0;
      audioError.play().catch(e => console.warn(e));
      showAlert({ title: '❌ Error', message: err.response?.data?.msg || 'Error al crear el producto.', type: 'error' });
    }
  };

  const handleUpdateProduct = async (payload, productId) => {
    try {
      console.log('CLIENT SENDING UPDATE PAYLOAD:', { ...payload, imagenLength: payload.imagen ? payload.imagen.length : 'NULL' });
      const token = localStorage.getItem('token');
      await axios.put(`${API_URL}/products/${productId}`, payload, { headers: { Authorization: `Bearer ${token}` } });
      setIsEditModalOpen(false);
      // Limpiar caché de imagen para forzar recarga con la nueva imagen
      clearCachedImage(productId);
      audioSuccess.currentTime = 0;
      audioSuccess.play().catch(e => console.warn(e));
      showAlert({ title: '✅ Éxito', message: 'Producto actualizado correctamente.' });
      await Promise.all([fetchData(), refreshProducts?.()]);
    } catch (err) {
      console.error('CLIENT UPDATE ERROR:', err);
      audioError.currentTime = 0;
      audioError.play().catch(e => console.warn(e));
      showAlert({ title: '❌ Error', message: err.response?.data?.msg || 'Error al actualizar el producto.', type: 'error' });
    }
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_URL}/products/${productToDelete.id_producto}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchData();
      setIsDeleteModalOpen(false);
      setProductToDelete(null);
      showAlert({ title: 'Éxito', message: `El producto ${productToDelete.nombre} fue eliminado.` });
    } catch (err) {
      const data = err?.response?.data;
      const msg = data?.msg || 'No se pudo eliminar el producto.';
      showAlert({ title: 'Error', message: msg, type: 'error' });
      if (data?.reasons) {
        setArchivePrompt({ open: true, product: productToDelete, detail: data.reasons });
      }
    }
  };

  const archiveProduct = async (p) => {
    try {
      const token = localStorage.getItem('token');
      await axios.patch(`${API_URL}/products/${p.id_producto}/archive`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setArchivePrompt({ open: false, product: null, detail: null });
      setIsDeleteModalOpen(false);
      setProductToDelete(null);
      await fetchData();
      showAlert({ title: 'Archivado', message: `"${p.nombre}" fue archivado (inactivo).` });
    } catch (e) {
      showAlert({ title: 'Error', message: e?.response?.data?.msg || 'No se pudo archivar el producto.', type: 'error' });
    }
  };

  const executeStockAdjustment = async (product, cantidad, razon) => {
    try {
      const token = localStorage.getItem('token');
      await axios.patch(`${API_URL}/products/${product.id_producto}/stock`,
        { cantidad, razon }, { headers: { Authorization: `Bearer ${token}` } }
      );
      setAdjustmentModal({ isOpen: false, product: null });
      showAlert({ title: 'Éxito', message: 'Stock actualizado correctamente.' });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo ajustar el stock.' });
    }
  };

  const handleAddCategory = async (name) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API_URL}/categories`, { nombre: name }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo agregar la categoría.' });
    }
  };
  const handleUpdateCategory = async (id, name) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API_URL}/categories/${id}`, { nombre: name }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo actualizar la categoría.' });
    }
  };
  const handleDeleteCategory = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_URL}/categories/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo eliminar la categoría. (Verifique que no esté en uso)' });
    }
  };
  const handleAddProvider = async (providerPayload) => {
    try {
      const token = localStorage.getItem('token');
      const body = typeof providerPayload === 'string' ? { nombre: providerPayload } : providerPayload;
      await axios.post(`${API_URL}/providers`, body, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo agregar el proveedor.' });
    }
  };
  const handleUpdateProvider = async (id, providerPayload) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API_URL}/providers/${id}`, providerPayload, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo actualizar el proveedor.' });
    }
  };
  const handleDeleteProvider = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_URL}/providers/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      await fetchData();
    } catch (error) {
      showAlert({ title: 'Error', message: error.response?.data?.msg || 'No se pudo eliminar el proveedor. (Verifique que no esté en uso)' });
    }
  };

  if (!initialLoadComplete) return <PageWrapper><CenteredMessage><Spinner /><p>Cargando Inventario...</p></CenteredMessage></PageWrapper>;
  if (error) return (
    <PageWrapper>
      <CenteredMessage style={{ color: '#c53030' }}>
        <FaExclamationTriangle style={{ fontSize: '2.5rem', marginBottom: '1rem', color: '#e53e3e' }} />
        <p style={{ marginBottom: '0.5rem', fontWeight: 600, fontSize: '1.1rem' }}>{error}</p>
        <p style={{ color: '#718096', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Verifica tu conexión a internet e intenta nuevamente.</p>
        <Button primary onClick={() => { setInitialLoadComplete(false); setError(null); fetchData(); }}>
          Reintentar
        </Button>
      </CenteredMessage>
    </PageWrapper>
  );

  const animationsEnabled = filtered.length <= LARGE_LIST_CUTOFF;
  const totalPages = Math.ceil(totalFilteredCount / ITEMS_PER_PAGE);

  return (
    <PageWrapper>
      <BackButton to="/dashboard"><FaArrowLeft /> Volver al Dashboard</BackButton>
      <HeaderContainer>
        <Title><FaBoxOpen /> Gestión de Inventario</Title>
        <ButtonGroup>
          <Button
            primary
            onClick={() => {
              if (!requireActionPermission('inventario.crear', 'Crear Nuevo Producto en Inventario')) return;
              openCreateModal();
            }}
            style={{ opacity: canCreate ? 1 : 0.72 }}
          >
            <FaPlus /> Crear Producto {!canCreate && '🔒'}
          </Button>
          <Button
            secondary
            onClick={() => {
              if (!requireActionPermission('inventario.codigos_barra', 'Generar e Imprimir Etiquetas / Códigos de Barra')) return;
              setInitialBarcodeProduct(null);
              setIsBarcodeModalOpen(true);
            }}
            title="Generador de Etiquetas / QR en Hoja A4"
            style={{ opacity: canBarcodes ? 1 : 0.72 }}
          >
            <FaBarcode /> Etiquetas A4 {!canBarcodes && '🔒'}
          </Button>
          <Button
            secondary
            onClick={() => {
              if (!requireActionPermission('inventario.crear', 'Gestionar Categorías de Productos')) return;
              setIsCategoryModalOpen(true);
            }}
            style={{ opacity: canCreate ? 1 : 0.72 }}
          >
            <FaTags /> Categorías {!canCreate && '🔒'}
          </Button>
          <Button
            secondary
            onClick={() => {
              if (!requireActionPermission('inventario.crear', 'Gestionar Proveedores de Inventario')) return;
              setIsProviderModalOpen(true);
            }}
            style={{ opacity: canCreate ? 1 : 0.72 }}
          >
            <FaTruck /> Proveedores {!canCreate && '🔒'}
          </Button>
          <Button
            secondary
            onClick={() => setIsLocationManagerOpen(true)}
            title="Gestionar Secciones y Estantes de Bodega"
          >
            <FaMapMarkerAlt /> Ubicaciones / Bodega
          </Button>
          <Button tertiary onClick={() => setIsHistoryModalOpen(true)}><FaHistory /> Historial</Button>
        </ButtonGroup>
      </HeaderContainer>

      <FilterContainer>
        {/* --- BLOQUE DE BÚSQUEDA MODIFICADO --- */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <SearchInputWrapper style={{ flex: 1 }}>
            <FaSearch style={{ position: 'absolute', left: 12, top: 14, color: '#a0aec0' }} />
            <SearchInput
              ref={searchRef}
              placeholder={searchType === 'code' ? "Buscar código..." : "Buscar nombre..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </SearchInputWrapper>
          <FilterToggleButton $active={searchType === 'description'} onClick={() => setSearchType('description')} title="Por Nombre"><FaFont /></FilterToggleButton>
          <FilterToggleButton $active={searchType === 'code'} onClick={() => setSearchType('code')} title="Por Código"><FaBarcode /></FilterToggleButton>
        </div>
        {/* -------------------------------------- */}

        <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="">Todas las categorías</option>
          {(Array.isArray(categories) ? categories : []).map(c => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
        </Select>
        <Select value={filterProvider} onChange={(e) => setFilterProvider(e.target.value)}>
          <option value="">Todos los proveedores</option>
          {(Array.isArray(providers) ? providers : []).map(p => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
        </Select>

        <Select
          value={filterSection}
          onChange={(e) => {
            setFilterSection(e.target.value);
            setFilterShelf('');
          }}
        >
          <option value="">Todas las secciones</option>
          <option value="unassigned">Sin ubicación asignada</option>
          {(Array.isArray(locations) ? locations : []).map(s => (
            <option key={s.id_seccion} value={s.id_seccion}>{s.nombre}</option>
          ))}
        </Select>

        {filterSection && filterSection !== 'unassigned' && (
          <Select value={filterShelf} onChange={(e) => setFilterShelf(e.target.value)}>
            <option value="">Todos los estantes</option>
            {((locations.find(s => String(s.id_seccion) === String(filterSection))?.estantes) || []).map(sh => (
              <option key={sh.id_estante} value={sh.id_estante}>{sh.nombre}</option>
            ))}
          </Select>
        )}

        <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ border: '1px solid #6366f1', background: '#f5f3ff' }}>
          <optgroup label="Nombre">
            <option value="name-asc">Nombre (A-Z)</option>
            <option value="name-desc">Nombre (Z-A)</option>
          </optgroup>
          <optgroup label="Existencia">
            <option value="stock-asc">Existencia (Menor a Mayor)</option>
            <option value="stock-desc">Existencia (Mayor a Menor)</option>
          </optgroup>
          <optgroup label="Precio">
            <option value="price-asc">Precio (Menor a Mayor)</option>
            <option value="price-desc">Precio (Mayor a Menor)</option>
          </optgroup>
        </Select>
      </FilterContainer>

      <div style={{ textAlign: 'right', marginBottom: '.5rem', color: '#4a5568', fontWeight: 'bold', fontSize: '0.9rem' }}>
        Página {currentPage} de {totalPages || 1} | Mostrando {(Array.isArray(filtered) ? filtered : []).length} de {totalFilteredCount} productos filtrados
      </div>

      <MobileCardGrid>
        {(Array.isArray(filtered) ? filtered : []).map((p) => {
          const cardProps = animationsEnabled ? { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: .12 } } : {};
          const low = p.existencia > 0 && p.existencia <= (p.minimo || 5);
          const out = p.existencia <= 0;
          return (
            <ProductCard key={p.id_producto} {...cardProps}>
    <LazyProductImage
      product={p}
      productId={p.id_producto}
      productName={p.nombre}
      onViewFull={(imgSrc) => setViewImage({ isOpen: true, product: p, productId: p.id_producto, imageUrl: imgSrc })}
      onOpenLocation={(prod) => setLocationModalProduct(prod)}
    />
              <CardHeader>
                <CardTitle title={p.nombre}>{p.nombre}</CardTitle>
                <CardCode>Código: {p.codigo}</CardCode>
              </CardHeader>
              <CardBody>
                {canViewCosts && <InfoTag><span>Costo</span><strong>{p.__fmt.costo}</strong></InfoTag>}
                <InfoTag><span>Venta</span><strong>{p.__fmt.venta}</strong></InfoTag>
                {p.__fmt.mayoreo && (
                  <InfoTag style={{ borderColor: '#bbf7d0', background: '#f0fdf4' }}>
                    <span style={{ color: '#15803d' }}>Mayoreo</span>
                    <strong style={{ color: '#15803d' }}>{p.__fmt.mayoreo}</strong>
                  </InfoTag>
                )}
                {(() => {
                  const reservado = Number(globalReservations?.totalByProduct?.[p.id_producto] || 0);
                  return (
                    <StockTag $low={low} $out={out}>
                      <span>Existencia</span>
                      <strong>
                        {p.existencia}
                        {reservado > 0 && (
                          <span style={{ fontSize: '0.72rem', color: '#f59e0b', display: 'block', fontWeight: 600 }}>
                            ({reservado} en caja)
                          </span>
                        )}
                      </strong>
                    </StockTag>
                  );
                })()}
                {canViewCosts && <InfoTag><span>Costo Total</span><strong>{p.__fmt.costoTotal}</strong></InfoTag>}
              </CardBody>
              <CardFooter>
                <ActionButton
                  className="label"
                  title="Generar Etiquetas A4"
                  onClick={() => {
                    if (!requireActionPermission('inventario.codigos_barra', 'Generar Etiquetas de Código de Barras')) return;
                    setInitialBarcodeProduct(p);
                    setIsBarcodeModalOpen(true);
                  }}
                >
                  <FaBarcode />
                </ActionButton>
                <ActionButton
                  className="adjust"
                  title="Ajustar Stock"
                  onClick={() => {
                    if (!requireActionPermission('inventario.editar', 'Ajustar Existencia / Stock de Producto')) return;
                    setAdjustmentModal({ isOpen: true, product: p });
                  }}
                >
                  <FaPlusCircle /><FaMinusCircle style={{ marginLeft: 4 }} />
                </ActionButton>
                <ActionButton
                  className="edit"
                  onClick={() => {
                    if (!requireActionPermission('inventario.editar', 'Editar Producto, Stock o Precios')) return;
                    openEditModal(p);
                  }}
                >
                  <FaEdit /> Editar {!canEdit && '🔒'}
                </ActionButton>
                <ActionButton
                  className="delete"
                  onClick={() => {
                    if (!requireActionPermission('inventario.eliminar', 'Eliminar Producto del Catálogo')) return;
                    openDeleteModal(p);
                  }}
                >
                  <FaTrash /> Eliminar {!canDelete && '🔒'}
                </ActionButton>
              </CardFooter>
            </ProductCard>
          );
        })}
      </MobileCardGrid>

      {totalFilteredCount > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', marginTop: '2rem', marginBottom: '3rem' }}>
          <Button secondary onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
          <div style={{ display: 'flex', gap: '8px' }}>
            {[...Array(totalPages)].map((_, i) => {
              const pageIdx = i + 1;
              if (totalPages > 7 && (pageIdx > 2 && pageIdx < totalPages - 1 && Math.abs(pageIdx - currentPage) > 1)) {
                if (pageIdx === 3 || pageIdx === totalPages - 2) return <span key={pageIdx}>...</span>;
                return null;
              }
              return (
                <Button key={pageIdx} secondary={pageIdx !== currentPage} primary={pageIdx === currentPage}
                  style={{ minWidth: '40px', padding: '0.5rem' }} onClick={() => setCurrentPage(pageIdx)}>{pageIdx}</Button>
              );
            })}
          </div>
          <Button secondary onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Siguiente</Button>
        </div>
      )}
      <AnimatePresence>
        {isCreateModalOpen && (
          <CreateProductModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onSave={handleCreateProduct}
            categories={categories}
            providers={providers}
            locations={locations}
            onLocationsReload={fetchData}
            allProductsRaw={allProductsRaw}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isEditModalOpen && (
          <EditProductModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSave={handleUpdateProduct}
            productToEdit={productToEdit}
            categories={categories}
            providers={providers}
            locations={locations}
            onLocationsReload={fetchData}
            allProductsRaw={allProductsRaw}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isDeleteModalOpen && (
          <ConfirmDialog
            open={isDeleteModalOpen}
            title="Confirmar Eliminación"
            message={`¿Estás seguro de que quieres eliminar el producto "${productToDelete?.nombre}"?`}
            onCancel={() => setIsDeleteModalOpen(false)}
            onConfirm={confirmDelete}
            confirmLabel="Sí, eliminar"
            danger
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {archivePrompt.open && (
          <ConfirmDialog
            open={archivePrompt.open}
            title="Eliminación bloqueada"
            message={
              <div style={{ textAlign: 'left', lineHeight: 1.6 }}>
                Este producto tiene referencias y no puede eliminarse.<br />
                <strong>Referencias:</strong><br />
                Ventas: {archivePrompt.detail?.ventas ?? 0}<br />
                Compras: {archivePrompt.detail?.compras ?? 0}<br />
                Movimientos (kardex): {archivePrompt.detail?.kardex ?? 0}<br /><br />
                Puedes <strong>archivarlo</strong> para ocultarlo del sistema sin perder historial.
              </div>
            }
            onCancel={() => setArchivePrompt({ open: false, product: null, detail: null })}
            onConfirm={() => archiveProduct(archivePrompt.product)}
            confirmLabel="Archivar producto"
            danger={false}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isCategoryModalOpen && (
          <ManagementModal
            title="Gestionar Categorías"
            items={categories}
            onAdd={handleAddCategory}
            onEdit={handleUpdateCategory}
            onDelete={handleDeleteCategory}
            onClose={() => setIsCategoryModalOpen(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isProviderModalOpen && (
          <ProvidersManagementModal
            providers={providers}
            onAdd={handleAddProvider}
            onEdit={handleUpdateProvider}
            onDelete={handleDeleteProvider}
            onClose={() => setIsProviderModalOpen(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isHistoryModalOpen && (<InventoryHistoryModal onClose={() => setIsHistoryModalOpen(false)} />)}
      </AnimatePresence>
      <AnimatePresence>
        {adjustmentModal.isOpen && (
          <StockAdjustmentModal isOpen={adjustmentModal.isOpen} product={adjustmentModal.product} onClose={() => setAdjustmentModal({ isOpen: false, product: null })} onConfirm={executeStockAdjustment} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {alert.isOpen && <AlertModal isOpen={alert.isOpen} onClose={closeAlert} title={alert.title} message={alert.message} />}
      </AnimatePresence>
      {viewImage.isOpen && (
        <ProductImageZoomModal
          product={viewImage.product || { id_producto: viewImage.productId }}
          imageUrl={viewImage.imageUrl}
          onClose={() => setViewImage({ isOpen: false, product: null, productId: null, imageUrl: null })}
        />
      )}
      <LocationManagerModal
        isOpen={isLocationManagerOpen}
        onClose={() => setIsLocationManagerOpen(false)}
        onChanged={fetchData}
      />
      <ProductLocationModal
        product={locationModalProduct}
        onClose={() => setLocationModalProduct(null)}
        onLocationUpdated={(updated) => {
          if (updated?.id_producto) {
            const targetId = Number(updated.id_producto);
            const applyPatch = (list) => (Array.isArray(list) ? list : []).map(p => (
              Number(p.id_producto) === targetId
                ? {
                    ...p,
                    id_seccion: updated.id_seccion ?? null,
                    seccion_nombre: updated.seccion_nombre ?? null,
                    id_estante: updated.id_estante ?? null,
                    estante_nombre: updated.estante_nombre ?? null,
                    ubicacion_nota: updated.ubicacion_nota ?? null,
                  }
                : p
            ));
            setAllProducts(applyPatch);
            setAllProductsRaw(applyPatch);
          }
          refreshProducts?.();
        }}
      />
      <AnimatePresence>
        {isBarcodeModalOpen && (
          <BarcodeTicketGeneratorModal
            isOpen={isBarcodeModalOpen}
            onClose={() => { setIsBarcodeModalOpen(false); setInitialBarcodeProduct(null); }}
            products={allProducts}
            categories={categories}
            initialProduct={initialBarcodeProduct}
          />
        )}
      </AnimatePresence>
    </PageWrapper>
  );
};

export default InventoryManagement;