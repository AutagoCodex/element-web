/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { logger } from "matrix-js-sdk/src/logger";
import { type MatrixClient } from "matrix-js-sdk/src/matrix";

import { _t, UserFriendlyError } from "../../../languageHandler";
import { getTrendingGiphyGifs, searchGiphyGifs, type GifSelectionPayload } from "../../../gif/giphy";
import { sendGifToRoom } from "../../../gif/sendGif";
import Spinner from "../elements/Spinner";
import BaseDialog from "./BaseDialog";

interface IProps {
    matrixClient: MatrixClient;
    roomId: string;
    threadId: string | null;
    initialQuery?: string;
    onFinished(): void;
}

const DEBOUNCE_MS = 220;
const GRID_STEP = 4;

const formatDimensions = (payload: GifSelectionPayload): string => {
    if (!payload.width || !payload.height) return "";
    return `${payload.width}×${payload.height}`;
};

const getErrorMessage = (error: unknown): string => {
    if (error instanceof UserFriendlyError) {
        return error.translatedMessage;
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return _t("slash_command|gif_send_failed");
};

export default function GifPickerDialog({ matrixClient, roomId, threadId, initialQuery, onFinished }: IProps): JSX.Element {
    const [query, setQuery] = useState(initialQuery?.trim() ?? "");
    const [results, setResults] = useState<GifSelectionPayload[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const requestIdRef = useRef(0);

    const loadResults = useCallback(async (searchTerm: string): Promise<void> => {
        const requestId = ++requestIdRef.current;

        setErrorMessage(null);
        setIsLoading(true);

        try {
            const nextResults = searchTerm.trim()
                ? await searchGiphyGifs(searchTerm)
                : await getTrendingGiphyGifs();

            if (requestId !== requestIdRef.current) {
                return;
            }

            setResults(nextResults);
            setActiveIndex(nextResults.length > 0 ? 0 : -1);
        } catch (error) {
            if (requestId !== requestIdRef.current) {
                return;
            }

            logger.warn("Failed to load GIF picker results", error);
            setResults([]);
            setActiveIndex(-1);
            setErrorMessage(_t("slash_command|gif_search_failed"));
        } finally {
            if (requestId === requestIdRef.current) {
                setIsLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            void loadResults(query);
        }, DEBOUNCE_MS);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [loadResults, query]);

    const selectGif = useCallback(
        async (payload: GifSelectionPayload): Promise<void> => {
            if (isSending) return;

            setErrorMessage(null);
            setIsSending(true);

            try {
                await sendGifToRoom(matrixClient, roomId, threadId, payload);
                onFinished();
            } catch (error) {
                logger.warn("Failed to send GIF from picker", error);
                setErrorMessage(getErrorMessage(error));
            } finally {
                setIsSending(false);
            }
        },
        [isSending, matrixClient, onFinished, roomId, threadId],
    );

    const handleArrowKey = useCallback(
        (delta: number): void => {
            if (!results.length || isLoading || isSending) {
                return;
            }

            setActiveIndex((current) => {
                if (current < 0) return 0;
                return (current + delta + results.length) % results.length;
            });
        },
        [isLoading, isSending, results.length],
    );

    const onDialogKeyDown = useCallback(
        (event: KeyboardEvent | React.KeyboardEvent): void => {
            if (event.defaultPrevented || isSending) {
                return;
            }

            const targetIsTextInput =
                event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
            const key = event.key;

            if (key === "ArrowRight") {
                if (targetIsTextInput) return;
                event.preventDefault();
                handleArrowKey(1);
                return;
            }

            if (key === "ArrowLeft") {
                if (targetIsTextInput) return;
                event.preventDefault();
                handleArrowKey(-1);
                return;
            }

            if (key === "ArrowDown") {
                event.preventDefault();
                handleArrowKey(GRID_STEP);
                return;
            }

            if (key === "ArrowUp") {
                event.preventDefault();
                handleArrowKey(-GRID_STEP);
                return;
            }

            if (key !== "Enter") {
                return;
            }

            if (activeIndex >= 0 && results[activeIndex]) {
                event.preventDefault();
                event.stopPropagation();
                void selectGif(results[activeIndex]);
                return;
            }

            event.preventDefault();
            void loadResults(query);
        },
        [activeIndex, handleArrowKey, isSending, loadResults, query, results, selectGif],
    );

    const statusText = useMemo(() => {
        if (query.trim()) {
            return _t("slash_command|gif_picker_results_for", {
                query: query.trim(),
            });
        }

        return _t("slash_command|gif_picker_trending");
    }, [query]);

    const hasResults = results.length > 0;

    return (
        <BaseDialog
            className="mx_GifPickerDialog"
            title={_t("slash_command|gif_picker_title")}
            fixedWidth={false}
            onFinished={onFinished}
            onKeyDown={onDialogKeyDown}
            contentId="mx_GifPickerDialog"
        >
            <div className="mx_Dialog_content mx_GifPickerDialog_content" id="mx_GifPickerDialog">
                <label htmlFor="mx_GifPickerDialog_search" className="mx_GifPickerDialog_label">
                    {_t("slash_command|gif_picker_search_label")}
                </label>
                <input
                    id="mx_GifPickerDialog_search"
                    className="mx_textinput mx_GifPickerDialog_search"
                    autoFocus={true}
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={_t("slash_command|gif_picker_search_placeholder")}
                    aria-label={_t("slash_command|gif_picker_search_label")}
                    disabled={isSending}
                />

                <p className="mx_GifPickerDialog_status">{statusText}</p>

                {errorMessage && <p className="mx_GifPickerDialog_error">{errorMessage}</p>}

                {isLoading && (
                    <div className="mx_GifPickerDialog_loading" role="status" aria-live="polite">
                        <Spinner size={24} />
                    </div>
                )}

                {!isLoading && !hasResults && !errorMessage && (
                    <p className="mx_GifPickerDialog_empty">
                        {query.trim()
                            ? _t("slash_command|gif_no_results", { query: query.trim() })
                            : _t("slash_command|gif_picker_empty")}
                    </p>
                )}

                <div className="mx_GifPickerDialog_grid" role="listbox" aria-label={_t("slash_command|gif_picker_results")}>
                    {results.map((result, index) => (
                        <button
                            key={result.id}
                            type="button"
                            role="option"
                            className={classNames("mx_GifPickerDialog_item", {
                                mx_GifPickerDialog_item_active: index === activeIndex,
                            })}
                            onClick={() => void selectGif(result)}
                            onMouseEnter={() => setActiveIndex(index)}
                            onFocus={() => setActiveIndex(index)}
                            aria-selected={index === activeIndex}
                            disabled={isSending}
                        >
                            <img
                                className="mx_GifPickerDialog_itemPreview"
                                src={result.previewUrl ?? result.mediaUrl}
                                alt={result.title}
                                loading="lazy"
                                decoding="async"
                            />
                            <span className="mx_GifPickerDialog_itemTitle">{result.title}</span>
                            <span className="mx_GifPickerDialog_itemMeta">{formatDimensions(result)}</span>
                        </button>
                    ))}
                </div>
            </div>
        </BaseDialog>
    );
}
