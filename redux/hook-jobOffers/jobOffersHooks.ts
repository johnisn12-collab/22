import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/app/redux/hooks';
import { useGetOffersQuery } from '@/app/redux/services/jobOffersApi';
import {
  setSearch,
  setFilters,
  setSortBy,
  setDate,
  setRating,
  setPaginaActual,
  setRegistrosPorPagina,
  setTitleOnly,
  setExact,
  updatePagination,
  restoreSavedState,
  resetFilters,
  enablePersistence,
} from './jobOfert';
import {
  selectSearchParams,
  selectJobOffersState,
} from './jobOffersSelectors';
import { parseUrlToFilters } from './jobOffersParsers';
import { restoreFromStorage } from './jobOffersStorage';
import { updateUrlParams } from './jobOffersNavigation';

/**
 * Hook principal que combina RTK Query con el slice de Redux
 * Reemplaza el useEffect que disparaba fetchOffers
 */
export function useJobOffers() {
  const dispatch = useAppDispatch();
  const params = useAppSelector(selectSearchParams);
  
  // Usar RTK Query en lugar de thunk
  const { data, error, isLoading, isFetching } = useGetOffersQuery({
    search: params.search,
    filters: params.filters,
    sortBy: params.sortBy,
    date: params.date || undefined,
    rating: params.rating || undefined,
    page: params.page,
    limit: params.limit,
    titleOnly: params.titleOnly,
    exact: params.exact,
  });

  // Actualizar paginación cuando lleguen datos
  useEffect(() => {
    if (data) {
      const totalPages = Math.ceil(data.total / params.limit) || 1;
      dispatch(updatePagination({
        total: data.total,
        page: params.page,
        limit: params.limit,
        totalPages,
        isInitialSearch: params.page === 1,
      }));
    }
  }, [data, dispatch, params.page, params.limit]);

  return {
    offers: data?.data || [],
    total: data?.total || 0,
    isLoading: isLoading || isFetching,
    error: error ? 'Error al cargar ofertas' : null,
  };
}

/**
 * Hook para inicializar desde URL en el primer render
 * Reemplaza useInitialUrlParams y useApplyQueryToStore
 */
export function useInitialUrlParams() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    // Si hay parámetros en URL, usarlos
    if ([...searchParams.keys()].length > 0) {
      const parsed = parseUrlToFilters(searchParams);
      
      dispatch(setSearch(parsed.search));
      dispatch(setFilters(parsed.filters));
      dispatch(setSortBy(parsed.sortBy));
      dispatch(setDate(parsed.date));
      dispatch(setRating(parsed.rating));
      dispatch(setPaginaActual(parsed.page));
      dispatch(setRegistrosPorPagina(parsed.limit));
      dispatch(setTitleOnly(parsed.titleOnly));
      dispatch(setExact(parsed.exact));
    } else {
      // Si no hay URL params, intentar restaurar desde localStorage
      const restored = restoreFromStorage();
      dispatch(restoreSavedState(restored));
    }
  }, [searchParams, dispatch]);
}

/**
 * Hook para sincronizar Redux state con URL
 * Reemplaza useSyncUrlParams
 */
export function useSyncUrlParams() {
  const router = useRouter();
  const params = useAppSelector(selectSearchParams);
  const prevParamsRef = useRef<string>('');

  useEffect(() => {
    const currentParams = JSON.stringify(params);
    
    // Evitar actualizaciones innecesarias
    if (currentParams === prevParamsRef.current) return;
    prevParamsRef.current = currentParams;

    // Actualizar URL
    updateUrlParams({
      search: params.search,
      filters: params.filters,
      sortBy: params.sortBy,
      date: params.date,
      rating: params.rating,
      page: params.page,
      limit: params.limit,
      titleOnly: params.titleOnly,
      exact: params.exact,
    });

    // También usar router.replace para Next.js
    const urlParams = new URLSearchParams();
    if (params.search) urlParams.set('search', params.search);
    if (params.titleOnly) urlParams.set('titleOnly', 'true');
    if (params.exact) urlParams.set('exact', 'true');
    if (params.filters?.range?.length) params.filters.range.forEach(r => urlParams.append('range', r));
    if (params.filters?.city) urlParams.set('city', params.filters.city);
    if (params.filters?.category?.length) urlParams.set('category', params.filters.category.join(','));
    if (params.filters?.tags?.length) urlParams.set('tags', params.filters.tags.join(','));
    if (params.filters?.minPrice != null) urlParams.set('minPrice', String(params.filters.minPrice));
    if (params.filters?.maxPrice != null) urlParams.set('maxPrice', String(params.filters.maxPrice));
    if (params.sortBy) urlParams.set('sort', params.sortBy);
    if (params.date) urlParams.set('date', params.date);
    if (params.rating != null) urlParams.set('rating', String(params.rating));
    if (params.page) urlParams.set('page', String(params.page));
    if (params.limit) urlParams.set('limit', String(params.limit));

    const queryString = urlParams.toString();
    const target = queryString ? `?${queryString}` : '';

    router.replace(target, { scroll: false });
  }, [params, router]);
}

/**
 * Hook para manejar el reset de filtros
 */
export function useResetFilters() {
  const dispatch = useAppDispatch();

  const handleReset = () => {
    dispatch(resetFilters());
    
    // Esperar un tick para que el estado se actualice
    setTimeout(() => {
      dispatch(enablePersistence());
    }, 0);
  };

  return handleReset;
}

/**
 * Hook para obtener el estado completo de jobOffers
 */
export function useJobOffersState() {
  return useAppSelector(selectJobOffersState);
}