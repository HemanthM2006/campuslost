import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMeta } from '../api/meta.js';

const MetaContext = createContext(null);

export function MetaProvider({ children }) {
  const [meta, setMeta] = useState({
    categories: [],
    zones: [],
    floors: [],
    desk: null,
    passwordResetEnabled: false,
    directPasswordReset: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMeta();
      setMeta({
        categories: data.categories || [],
        zones: data.zones || [],
        floors: data.floors || [],
        desk: data.desk || null,
        passwordResetEnabled: Boolean(data.passwordResetEnabled),
        directPasswordReset: Boolean(data.directPasswordReset),
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(() => {
    const categoryMap = new Map(meta.categories.map((c) => [c.id, c]));
    const zoneMap = new Map(meta.zones.map((z) => [z.id, z]));
    const floorMap = new Map(meta.floors.map((f) => [f.id, f]));

    const categoryLabel = (id) => categoryMap.get(id)?.label || id || '';
    const zoneLabel = (id) => zoneMap.get(id)?.label || id || '';
    const floorLabel = (id) => floorMap.get(id)?.label || id || '';
    const isIndoor = (zoneId) => Boolean(zoneMap.get(zoneId)?.indoor);
    const isSensitiveCategory = (categoryId) => Boolean(categoryMap.get(categoryId)?.sensitive);
    const isAdjacent = (a, b) => {
      if (!a || !b || a === b) return false;
      const za = zoneMap.get(a);
      const zb = zoneMap.get(b);
      if (!za || !zb) return false;
      return za.adjacent.includes(b) || zb.adjacent.includes(a);
    };

    const formatLocation = (item) => {
      if (!item) return '';
      if (item.zone === 'other') {
        return item.locationDetail?.trim() || 'Other';
      }
      const zLabel = zoneLabel(item.zone);
      if (!zLabel) return '';
      if (item.floor) {
        const fLabel = floorLabel(item.floor);
        return fLabel ? `${zLabel}, ${fLabel}` : zLabel;
      }
      return zLabel;
    };

    return {
      ...meta,
      loading,
      error,
      reload: load,
      categoryLabel,
      zoneLabel,
      floorLabel,
      isIndoor,
      isSensitiveCategory,
      isAdjacent,
      formatLocation,
    };
  }, [meta, loading, error, load]);

  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta() {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error('useMeta must be used inside MetaProvider');
  return ctx;
}
