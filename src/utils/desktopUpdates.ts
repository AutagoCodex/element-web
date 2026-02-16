/*
Copyright 2026 New Vector Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { MatrixClientPeg } from "../MatrixClientPeg";

const UPDATE_BADGE_KEY_PREFIX = "mx_desktop_update_badge";
const DEFAULT_STORAGE_SCOPE = "anonymous";

function getCurrentUserId(): string | undefined {
    return MatrixClientPeg.get()?.getSafeUserId() || undefined;
}

function getStorageKey(userId = getCurrentUserId()): string {
    return `${UPDATE_BADGE_KEY_PREFIX}:${userId ?? DEFAULT_STORAGE_SCOPE}`;
}

export function getDesktopUpdateBadgeRelease(userId?: string): string | null {
    try {
        return window.localStorage.getItem(getStorageKey(userId));
    } catch {
        return null;
    }
}

export function setDesktopUpdateBadgeRelease(releaseName: string, userId?: string): void {
    try {
        window.localStorage.setItem(getStorageKey(userId), releaseName);
    } catch {
        // Ignore storage failures and keep runtime behaviour functional.
    }
}

export function clearDesktopUpdateBadge(userId?: string): void {
    try {
        window.localStorage.removeItem(getStorageKey(userId));
    } catch {
        // Ignore storage failures and keep runtime behaviour functional.
    }
}

export async function hasPendingDesktopUpdate(getAppVersion: () => Promise<string>, userId?: string): Promise<boolean> {
    const releaseName = getDesktopUpdateBadgeRelease(userId);
    if (!releaseName) {
        return false;
    }

    try {
        const currentVersion = await getAppVersion();
        if (currentVersion === releaseName) {
            clearDesktopUpdateBadge(userId);
            return false;
        }
    } catch {
        // If we cannot determine current version, keep showing indicator.
    }

    return true;
}
