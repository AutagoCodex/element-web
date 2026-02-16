/*
Copyright 2026 New Vector Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { logger } from "matrix-js-sdk/src/logger";

import SdkConfig from "../SdkConfig";
import { MatrixClientPeg } from "../MatrixClientPeg";

const GIPHY_SEARCH_URL = "https://api.giphy.com/v1/gifs/search";
const GIPHY_TRENDING_URL = "https://api.giphy.com/v1/gifs/trending";
export const DEFAULT_GIPHY_RESULT_LIMIT = 8;
export const MAX_GIPHY_RESULT_LIMIT = 20;
export const DEFAULT_GIPHY_RATING = "pg-13";
const GIF_PAYLOAD_PREFIX = "--giphy=";
const GIPHY_SETTINGS_STORAGE_KEY_PREFIX = "mx_giphy_settings_v1";
const GIPHY_DEFAULT_STORAGE_SCOPE = "anonymous";

export interface GifSelectionPayload {
    id: string;
    title: string;
    mediaUrl: string;
    previewUrl?: string;
    width?: number;
    height?: number;
    size?: number;
    mimeType?: string;
}

export interface GiphyUserSettings {
    apiKey?: string;
    limit?: number;
    rating?: string;
}

interface GiphyImageFormat {
    url?: string;
    width?: string;
    height?: string;
    size?: string;
}

interface GiphyResult {
    id: string;
    title?: string;
    images?: {
        original?: GiphyImageFormat;
        fixed_width_small?: GiphyImageFormat;
    };
}

interface GiphySearchResponse {
    data?: GiphyResult[];
}

function parsePositiveInt(value: unknown): number | undefined {
    if (typeof value === "number" && Number.isFinite(value)) {
        const parsed = Math.floor(value);
        return parsed > 0 ? parsed : undefined;
    }

    if (typeof value === "string") {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
            const normalized = Math.floor(parsed);
            return normalized > 0 ? normalized : undefined;
        }
    }

    return undefined;
}

function clampResultLimit(value: number | undefined): number {
    if (value === undefined) {
        return DEFAULT_GIPHY_RESULT_LIMIT;
    }

    return Math.min(Math.max(value, 1), MAX_GIPHY_RESULT_LIMIT);
}

function sanitiseApiKey(value: unknown): string | undefined {
    if (typeof value !== "string") {
        return undefined;
    }

    const trimmed = value.trim();
    return trimmed || undefined;
}

function sanitiseRating(value: unknown): string | undefined {
    if (typeof value !== "string") {
        return undefined;
    }

    const trimmed = value.trim();
    return trimmed || undefined;
}

function getCurrentUserId(): string | undefined {
    return MatrixClientPeg.get()?.getSafeUserId() || undefined;
}

function getUserStorageKey(userId = getCurrentUserId()): string {
    return `${GIPHY_SETTINGS_STORAGE_KEY_PREFIX}:${userId ?? GIPHY_DEFAULT_STORAGE_SCOPE}`;
}

function sanitiseSettings(settings: Partial<Record<keyof GiphyUserSettings, unknown>>): GiphyUserSettings {
    return {
        apiKey: sanitiseApiKey(settings.apiKey),
        rating: sanitiseRating(settings.rating),
        limit: parsePositiveInt(settings.limit),
    };
}

export function getStoredGiphySettings(userId?: string): GiphyUserSettings {
    try {
        const raw = window.localStorage.getItem(getUserStorageKey(userId));
        if (!raw) {
            return {};
        }

        const parsed = JSON.parse(raw) as Partial<GiphyUserSettings>;
        return sanitiseSettings(parsed);
    } catch {
        return {};
    }
}

export function saveStoredGiphySettings(
    settings: Partial<Record<keyof GiphyUserSettings, unknown>>,
    userId?: string,
): void {
    const sanitised = sanitiseSettings(settings);

    if (!sanitised.apiKey && !sanitised.rating && sanitised.limit === undefined) {
        clearStoredGiphySettings(userId);
        return;
    }

    try {
        window.localStorage.setItem(getUserStorageKey(userId), JSON.stringify(sanitised));
    } catch {
        // Ignore storage failures and keep GIF features functional.
    }
}

export function clearStoredGiphySettings(userId?: string): void {
    try {
        window.localStorage.removeItem(getUserStorageKey(userId));
    } catch {
        // Ignore storage failures and keep GIF features functional.
    }
}

function getConfigGiphySettings(): GiphyUserSettings {
    const giphyConfig = SdkConfig.getObject("giphy");

    return {
        apiKey: sanitiseApiKey(giphyConfig?.get("api_key")),
        rating: sanitiseRating(giphyConfig?.get("rating")),
        limit: parsePositiveInt(giphyConfig?.get("limit")),
    };
}

function getGiphyConfig(): { apiKey?: string; limit: number; rating: string } {
    const userSettings = getStoredGiphySettings();
    const configSettings = getConfigGiphySettings();

    const apiKey = userSettings.apiKey ?? configSettings.apiKey;
    const rating = userSettings.rating ?? configSettings.rating ?? DEFAULT_GIPHY_RATING;
    const limit = clampResultLimit(userSettings.limit ?? configSettings.limit);

    return {
        apiKey,
        limit,
        rating,
    };
}

function getLanguage(): string {
    const locale = typeof navigator === "undefined" ? "en" : navigator.language || "en";
    return locale.split("-")[0].split("_")[0] || "en";
}

async function fetchGiphyResults(url: string, params: URLSearchParams): Promise<GifSelectionPayload[]> {
    const response = await fetch(`${url}?${params.toString()}`);
    if (!response.ok) {
        throw new Error(`GIPHY request failed with HTTP ${response.status}`);
    }

    const body = (await response.json()) as GiphySearchResponse;
    return (body.data ?? [])
        .map((result) => mapToPayload(result))
        .filter((payload): payload is GifSelectionPayload => Boolean(payload));
}

function getResultLimit(limit: number | undefined, configuredLimit: number): number {
    const parsedLimit = parsePositiveInt(limit);
    return clampResultLimit(parsedLimit ?? configuredLimit);
}

export function hasGiphyApiKey(): boolean {
    return Boolean(getGiphyConfig().apiKey);
}

export function hasConfiguredGiphyApiKey(): boolean {
    return Boolean(getConfigGiphySettings().apiKey);
}

export async function searchGiphyGifs(query: string, limit?: number): Promise<GifSelectionPayload[]> {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];

    const config = getGiphyConfig();
    if (!config.apiKey) {
        return [];
    }

    const params = new URLSearchParams({
        q: trimmedQuery,
        api_key: config.apiKey,
        limit: String(getResultLimit(limit, config.limit)),
        rating: config.rating,
        lang: getLanguage(),
    });

    return fetchGiphyResults(GIPHY_SEARCH_URL, params);
}

export async function getTrendingGiphyGifs(limit?: number): Promise<GifSelectionPayload[]> {
    const config = getGiphyConfig();
    if (!config.apiKey) {
        return [];
    }

    const params = new URLSearchParams({
        api_key: config.apiKey,
        limit: String(getResultLimit(limit, config.limit)),
        rating: config.rating,
        lang: getLanguage(),
    });

    return fetchGiphyResults(GIPHY_TRENDING_URL, params);
}

function toInt(value?: string): number | undefined {
    if (!value) {
        return undefined;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        return undefined;
    }

    return Math.floor(parsed);
}

function mapToPayload(result: GiphyResult): GifSelectionPayload | null {
    const original = result.images?.original;
    if (!original?.url) {
        return null;
    }

    const preview = result.images?.fixed_width_small;

    return {
        id: result.id,
        title: result.title || `GIF ${result.id}`,
        mediaUrl: original.url,
        previewUrl: preview?.url ?? original.url,
        width: toInt(original.width),
        height: toInt(original.height),
        size: toInt(original.size),
        mimeType: "image/gif",
    };
}

function encodeToBase64Url(value: string): string {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });

    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeFromBase64Url(value: string): string {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const paddingLength = (4 - (base64.length % 4)) % 4;
    const padded = `${base64}${"=".repeat(paddingLength)}`;

    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

export function makeGifCommandArgument(payload: GifSelectionPayload): string {
    return `${GIF_PAYLOAD_PREFIX}${encodeToBase64Url(JSON.stringify(payload))}`;
}

export function parseGifCommandArgument(args?: string): { payload?: GifSelectionPayload; query?: string } {
    const trimmed = args?.trim();
    if (!trimmed) {
        return {};
    }

    if (!trimmed.startsWith(GIF_PAYLOAD_PREFIX)) {
        return { query: trimmed };
    }

    const encodedPayload = trimmed.slice(GIF_PAYLOAD_PREFIX.length);
    try {
        const decoded = decodeFromBase64Url(encodedPayload);
        const payload = JSON.parse(decoded) as GifSelectionPayload;

        if (!payload.mediaUrl || !payload.id) {
            return {};
        }

        return { payload };
    } catch (error) {
        logger.warn("Failed to decode /gif payload", error);
        return {};
    }
}
