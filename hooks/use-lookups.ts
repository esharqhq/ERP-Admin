"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lookupService } from "@/lib/services/lookup.service";
import { refetchAfterRefusal } from "@/lib/countries/countries";
import type {
  CreateCityRequest,
  CreateCountryRequest,
  CreatePropertyCategoryRequest,
  UpdateCityRequest,
  UpdateCountryRequest,
  UpdatePropertyCategoryRequest,
} from "@/lib/types/lookup.types";

const CATEGORY_KEY = ["property-categories"] as const;

/**
 * Property categories. Two distinct cache entries — `includeInactive` is part
 * of the key, because the inactive-inclusive list is a strict superset and
 * sharing one entry would let a management screen's fetch leak deactivated
 * categories into a picker that must not offer them.
 *
 * Lookup data changes rarely and is read on several screens, so it is held for
 * an hour rather than refetched per mount.
 */
export function usePropertyCategories(includeInactive = false) {
  return useQuery({
    queryKey: [...CATEGORY_KEY, includeInactive],
    queryFn: () => lookupService.getPropertyCategories(includeInactive),
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Both mutations invalidate the **prefix**, not the entry they were called from.
 * The two `includeInactive` variants are separate cache entries, and every
 * picker in the app reads the active-only one — invalidating just the
 * management screen's inactive-inclusive entry would leave those pickers
 * serving an hour-stale list that omits a category the admin just created.
 */
export function useCreatePropertyCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePropertyCategoryRequest) =>
      lookupService.createPropertyCategory(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORY_KEY }),
  });
}

/** Also the deactivate/reactivate path — `isActive` is a normal field on this patch. */
export function useUpdatePropertyCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdatePropertyCategoryRequest }) =>
      lookupService.updatePropertyCategory(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORY_KEY }),
  });
}

const COUNTRY_KEY = ["countries"] as const;
const CITY_KEY = ["cities"] as const;

/**
 * Countries — every location picker and filter, and the Countries settings screen.
 * Held for an hour like the categories above.
 *
 * `includeInactive` is part of the key, for the same reason as the categories: the
 * management screen's inclusive list must never leak deactivated rows into a picker.
 */
export function useCountries(includeInactive = false) {
  return useQuery({
    queryKey: [...COUNTRY_KEY, includeInactive],
    queryFn: () => lookupService.getCountries(includeInactive),
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Cities under one country. **Idle until a country is chosen** — there is no
 * endpoint that returns cities without one, and calling with `undefined` would
 * request `/api/countries/undefined/cities` and take a 404.
 *
 * Key `["cities", countryId, includeInactive]`: switching country serves that
 * country's list, and a city write invalidates `["cities", countryId]` — both
 * variants of that one country.
 */
export function useCities(countryId?: string, includeInactive = false) {
  return useQuery({
    queryKey: [...CITY_KEY, countryId ?? null, includeInactive],
    queryFn: () => lookupService.getCities(countryId as string, includeInactive),
    enabled: Boolean(countryId),
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * After a refusal that names a row the hour-cached lists may not show — a code or
 * name another admin just took, a row that has gone — refetch the lists it is
 * about, so the message ("reactivate that one", "reload the list") points at
 * something on screen. `countryId` scopes the city refetch to one country.
 */
function useRefetchAfterRefusal(countryId?: string) {
  const qc = useQueryClient();
  return (err: unknown) => {
    const what = refetchAfterRefusal(err);
    if (what.countries) void qc.invalidateQueries({ queryKey: COUNTRY_KEY });
    if (what.cities) {
      void qc.invalidateQueries({ queryKey: countryId ? [...CITY_KEY, countryId] : CITY_KEY });
    }
  };
}

/**
 * Country writes invalidate the **prefix**, so every picker's active-only list
 * refreshes with the management screen's. A rename does not refresh names the
 * server already resolved into owner, worker or property responses — those refetch
 * on their own schedule.
 */
export function useCreateCountry() {
  const qc = useQueryClient();
  const onError = useRefetchAfterRefusal();
  return useMutation({
    mutationFn: (body: CreateCountryRequest) => lookupService.createCountry(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: COUNTRY_KEY }),
    onError,
  });
}

/** Also the deactivate/reactivate path. */
export function useUpdateCountry() {
  const qc = useQueryClient();
  const onError = useRefetchAfterRefusal();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCountryRequest }) =>
      lookupService.updateCountry(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: COUNTRY_KEY }),
    onError,
  });
}

/** City writes invalidate that one country's lists (both `includeInactive` variants). */
export function useCreateCity(countryId: string) {
  const qc = useQueryClient();
  const onError = useRefetchAfterRefusal(countryId);
  return useMutation({
    mutationFn: (body: CreateCityRequest) => lookupService.createCity(countryId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...CITY_KEY, countryId] }),
    onError,
  });
}

/** Also the deactivate/reactivate path. */
export function useUpdateCity(countryId: string) {
  const qc = useQueryClient();
  const onError = useRefetchAfterRefusal(countryId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCityRequest }) =>
      lookupService.updateCity(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...CITY_KEY, countryId] }),
    onError,
  });
}
