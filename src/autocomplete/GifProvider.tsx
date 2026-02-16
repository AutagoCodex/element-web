/*
Copyright 2026 New Vector Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import React from "react";
import { type Room } from "matrix-js-sdk/src/matrix";
import { logger } from "matrix-js-sdk/src/logger";

import { _t } from "../languageHandler";
import AutocompleteProvider from "./AutocompleteProvider";
import { type ICompletion, type ISelectionRange } from "./Autocompleter";
import { GifCompletion } from "./Components";
import { makeGifCommandArgument, searchGiphyGifs, hasGiphyApiKey } from "../gif/giphy";
import { parseCommandString } from "../slash-commands/SlashCommands";

const GIF_COMMAND_RE = /(^\/gif(?:\s+.*)?)/g;

export default class GifProvider extends AutocompleteProvider {
    public constructor(_room: Room) {
        super({ commandRegex: GIF_COMMAND_RE });
    }

    public async getCompletions(
        query: string,
        selection: ISelectionRange,
        _force = false,
        limit = -1,
    ): Promise<ICompletion[]> {
        const { command, range } = this.getCurrentCommand(query, selection);
        if (!command || !range || !hasGiphyApiKey()) {
            return [];
        }

        const { cmd, args } = parseCommandString(command[0]);
        if (cmd !== "gif") {
            return [];
        }

        const searchQuery = args?.trim();
        if (!searchQuery) {
            return [];
        }

        try {
            const results = await searchGiphyGifs(searchQuery, limit > 0 ? limit : undefined);
            return results.map((result) => ({
                completion: `/gif ${makeGifCommandArgument(result)}`,
                type: "command",
                component: (
                    <GifCompletion
                        previewUrl={result.previewUrl ?? result.mediaUrl}
                        title={result.title}
                        subtitle={formatDimensions(result.width, result.height)}
                        description={_t("composer|autocomplete|gif_pick_to_send")}
                    />
                ),
                range,
            }));
        } catch (error) {
            logger.warn("Failed to load GIF completions", error);
            return [];
        }
    }

    public getName(): string {
        return `🎞️ ${_t("composer|autocomplete|gif_description")}`;
    }

    public renderCompletions(completions: React.ReactNode[]): React.ReactNode {
        return (
            <div
                className="mx_Autocomplete_Completion_container_gif"
                role="presentation"
                aria-label={_t("composer|autocomplete|gif_a11y")}
            >
                {completions}
            </div>
        );
    }
}

function formatDimensions(width?: number, height?: number): string {
    if (!width || !height) {
        return "";
    }

    return `${width}×${height}`;
}
