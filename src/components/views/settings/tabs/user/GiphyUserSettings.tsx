/*
Copyright 2026 New Vector Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import React, { type ChangeEvent, useMemo, useState } from "react";

import { _t } from "../../../../../languageHandler";
import AccessibleButton from "../../../elements/AccessibleButton";
import Field from "../../../elements/Field";
import {
    clearStoredGiphySettings,
    DEFAULT_GIPHY_RATING,
    DEFAULT_GIPHY_RESULT_LIMIT,
    getStoredGiphySettings,
    hasConfiguredGiphyApiKey,
    MAX_GIPHY_RESULT_LIMIT,
    saveStoredGiphySettings,
} from "../../../../../gif/giphy";
import { SettingsSubsectionText } from "../../shared/SettingsSubsection";

const GiphyUserSettings: React.FC = () => {
    const initialSettings = useMemo(() => getStoredGiphySettings(), []);

    const [apiKey, setApiKey] = useState(initialSettings.apiKey ?? "");
    const [rating, setRating] = useState(initialSettings.rating ?? DEFAULT_GIPHY_RATING);
    const [limit, setLimit] = useState(
        String(initialSettings.limit ?? DEFAULT_GIPHY_RESULT_LIMIT),
    );
    const [statusMessage, setStatusMessage] = useState<"saved" | "cleared" | null>(null);

    const onSave = (): void => {
        saveStoredGiphySettings({
            apiKey,
            rating,
            limit,
        });

        setStatusMessage("saved");
    };

    const onUseConfigFallback = (): void => {
        clearStoredGiphySettings();
        setApiKey("");
        setRating(DEFAULT_GIPHY_RATING);
        setLimit(String(DEFAULT_GIPHY_RESULT_LIMIT));
        setStatusMessage("cleared");
    };

    const onApiKeyChange = (event: ChangeEvent<HTMLInputElement>): void => {
        setApiKey(event.target.value);
        setStatusMessage(null);
    };

    const onRatingChange = (event: ChangeEvent<HTMLInputElement>): void => {
        setRating(event.target.value);
        setStatusMessage(null);
    };

    const onLimitChange = (event: ChangeEvent<HTMLInputElement>): void => {
        setLimit(event.target.value);
        setStatusMessage(null);
    };

    return (
        <div className="mx_GiphyUserSettings">
            <Field
                id="mx_GiphyUserSettings_apiKey"
                label={_t("settings|preferences|giphy_api_key")}
                type="password"
                value={apiKey}
                autoComplete="off"
                placeholder={_t("settings|preferences|giphy_api_key_placeholder")}
                onChange={onApiKeyChange}
            />
            <Field
                id="mx_GiphyUserSettings_rating"
                label={_t("settings|preferences|giphy_rating")}
                type="text"
                value={rating}
                autoComplete="off"
                placeholder={DEFAULT_GIPHY_RATING}
                onChange={onRatingChange}
            />
            <Field
                id="mx_GiphyUserSettings_limit"
                label={_t("settings|preferences|giphy_limit")}
                type="number"
                min="1"
                max={String(MAX_GIPHY_RESULT_LIMIT)}
                value={limit}
                onChange={onLimitChange}
            />
            <div className="mx_GiphyUserSettings_actions">
                <AccessibleButton kind="primary_outline" onClick={onSave}>
                    {_t("settings|preferences|giphy_save")}
                </AccessibleButton>
                <AccessibleButton kind="secondary" onClick={onUseConfigFallback}>
                    {_t("settings|preferences|giphy_use_config_fallback")}
                </AccessibleButton>
            </div>
            {statusMessage === "saved" && (
                <SettingsSubsectionText>{_t("settings|preferences|giphy_saved")}</SettingsSubsectionText>
            )}
            {statusMessage === "cleared" && (
                <SettingsSubsectionText>{_t("settings|preferences|giphy_cleared")}</SettingsSubsectionText>
            )}
            {!apiKey.trim() && hasConfiguredGiphyApiKey() && (
                <SettingsSubsectionText>{_t("settings|preferences|giphy_fallback_hint")}</SettingsSubsectionText>
            )}
            {!apiKey.trim() && !hasConfiguredGiphyApiKey() && (
                <SettingsSubsectionText>{_t("settings|preferences|giphy_missing_key_hint")}</SettingsSubsectionText>
            )}
        </div>
    );
};

export default GiphyUserSettings;
