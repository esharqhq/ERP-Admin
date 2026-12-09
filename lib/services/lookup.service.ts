import { apiClient } from "@/lib/http/client";
import type {
  CityDto,
  CountryDto,
  CreateCityRequest,
  CreateCountryRequest,
  CreatePropertyCategoryRequest,
  PropertyCategoryDto,
  UpdateCityRequest,
  UpdateCountryRequest,
  UpdatePropertyCategoryRequest,
} from "@/lib/types/lookup.types";

export const lookupService = {
  /**
   * FND-1 property categories. The GET carries **no** `[RequirePermission]` —
   * any authenticated user may read it, so this needs no permission gate.
   *
   * Returns **active categories only** by default. `includeInactive` is honored
   * solely for callers holding `property_category:update`; for anyone else the
   * backend forces it false rather than refusing, so the flag is safe to send
   * and its effect is not guaranteed. Pass it on the management screen (which
   * must show deactivated rows to reactivate them), leave it off for pickers —
   * assigning a deactivated category to a property is `400
   * property_category_inactive`.
   */
  getPropertyCategories: async (
    includeInactive = false,
  ): Promise<PropertyCategoryDto[]> => {
    const params = includeInactive ? { includeInactive: true } : {};
    const { data } = await apiClient.get<PropertyCategoryDto[]>(
      "/api/property-categories",
      { params },
    );
    return data;
  },

  /** `property_category:create` (160001). 201; `400 code_exists` on a duplicate code. */
  createPropertyCategory: async (
    body: CreatePropertyCategoryRequest,
  ): Promise<PropertyCategoryDto> => {
    const { data } = await apiClient.post<PropertyCategoryDto>(
      "/api/property-categories",
      body,
    );
    return data;
  },

  /**
   * `property_category:update` (160002). A patch — omitted fields keep their
   * value. Also the deactivate/reactivate path (`isActive`), since the resource
   * has no DELETE.
   */
  updatePropertyCategory: async (
    id: string,
    body: UpdatePropertyCategoryRequest,
  ): Promise<PropertyCategoryDto> => {
    const { data } = await apiClient.put<PropertyCategoryDto>(
      `/api/property-categories/${id}`,
      body,
    );
    return data;
  },

  /**
   * FND-1 §5.2. Public (no token needed). `includeInactive` is honoured only for
   * `country:update` and silently ignored otherwise — pass it on the management
   * screen only; pickers must never offer a deactivated country.
   */
  getCountries: async (includeInactive = false): Promise<CountryDto[]> => {
    const { data } = await apiClient.get<CountryDto[]>("/api/countries", {
      params: includeInactive ? { includeInactive: true } : undefined,
    });
    return data;
  },

  /**
   * FND-1 §5.3. Scoped to a country by necessity — there is no flat all-cities
   * endpoint. An unknown `countryId` is `404 country_not_found`, so only call this
   * with an id that came from `getCountries`. `includeInactive` is honoured only
   * for `city:update`.
   */
  getCities: async (countryId: string, includeInactive = false): Promise<CityDto[]> => {
    const { data } = await apiClient.get<CityDto[]>(
      `/api/countries/${countryId}/cities`,
      { params: includeInactive ? { includeInactive: true } : undefined },
    );
    return data;
  },

  /** FND-1 §6.3 — `country:create`. 201; `400 code_exists` (deactivated rows count). */
  createCountry: async (body: CreateCountryRequest): Promise<CountryDto> => {
    const { data } = await apiClient.post<CountryDto>("/api/countries", body);
    return data;
  },

  /** `country:update` — a patch; also the deactivate/reactivate path. Unknown id: `404`, no body. */
  updateCountry: async (id: string, body: UpdateCountryRequest): Promise<CountryDto> => {
    const { data } = await apiClient.put<CountryDto>(`/api/countries/${id}`, body);
    return data;
  },

  /** FND-1 §6.4 — `city:create`. 201; `400 name_exists`, `404 country_not_found`. */
  createCity: async (countryId: string, body: CreateCityRequest): Promise<CityDto> => {
    const { data } = await apiClient.post<CityDto>(`/api/countries/${countryId}/cities`, body);
    return data;
  },

  /** FND-1 §6.5 — `city:update`. `400 name_exists`; unknown id: `404`, no body. */
  updateCity: async (id: string, body: UpdateCityRequest): Promise<CityDto> => {
    const { data } = await apiClient.put<CityDto>(`/api/cities/${id}`, body);
    return data;
  },
};
