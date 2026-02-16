/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import Modal from "../Modal";
import GifPickerDialog from "../components/views/dialogs/GifPickerDialog";
import { TimelineRenderingType } from "../contexts/RoomContext";
import { _td, UserFriendlyError } from "../languageHandler";
import { hasGiphyApiKey, parseGifCommandArgument } from "../gif/giphy";
import { sendGifToRoom } from "../gif/sendGif";
import { Command } from "./command";
import { CommandCategories } from "./interface";
import { reject, success } from "./utils";

const gif = new Command({
    command: "gif",
    args: "[search terms]",
    description: _td("slash_command|gif"),
    runFn: function (cli, roomId, threadId, args = "") {
        if (!hasGiphyApiKey()) {
            return reject(new UserFriendlyError("slash_command|gif_not_configured"));
        }

        const { payload, query } = parseGifCommandArgument(args);
        if (payload) {
            return success(sendGifToRoom(cli, roomId, threadId, payload));
        }

        Modal.createDialog(
            GifPickerDialog,
            {
                matrixClient: cli,
                roomId,
                threadId,
                initialQuery: query,
            },
            "mx_GifPickerDialog_wrapper",
        );

        return success();
    },
    category: CommandCategories.messages,
    renderingTypes: [TimelineRenderingType.Room, TimelineRenderingType.Thread],
});

export default gif;
