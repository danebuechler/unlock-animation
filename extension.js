// Unlock Animation — plays an animation on the desktop when the screen unlocks.
//
// GNOME leaves the 'unlock-dialog' session mode at the instant authentication
// succeeds (password or fingerprint, same path), just before the lock curtain
// starts sliding away. We catch that transition and animate the whole UI
// (Main.layoutManager.uiGroup, which holds windows, panel and dock) back into
// place, while optionally fading the lock curtain instead of sliding it.

import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Start state of uiGroup for each effect; every effect ends at identity.
const EFFECTS = {
    zoom:  {scale: 0.88, opacity: 0},
    pop:   {scale: 1.08, opacity: 0},
    rise:  {translationY: 120, opacity: 0},
    swing: {scale: 0.94, rotationX: 14, opacity: 0},
};

const IDENTITY = {
    scale_x: 1, scale_y: 1,
    translation_y: 0,
    rotation_angle_x: 0,
    opacity: 255,
};

export default class UnlockAnimationExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._lastMode = Main.sessionMode.currentMode;

        this._modeId = Main.sessionMode.connect('updated', () => this._onModeUpdated());
        this._lockedId = Main.screenShield?.connect('locked-changed', () => {
            if (!Main.screenShield.locked)
                this._restoreCurtain();
        }) ?? 0;
    }

    disable() {
        // disable() is also called if the user turns the extension off while
        // locked; make sure nothing is left half-animated or invisible.
        if (this._modeId)
            Main.sessionMode.disconnect(this._modeId);
        if (this._lockedId)
            Main.screenShield?.disconnect(this._lockedId);
        this._modeId = this._lockedId = 0;

        this._resetUi();
        this._restoreCurtain();
        this._settings = null;
    }

    _onModeUpdated() {
        const prev = this._lastMode;
        const now = Main.sessionMode.currentMode;
        this._lastMode = now;

        if (prev === 'unlock-dialog' && now !== 'unlock-dialog')
            this._playUnlock();
    }

    get _curtain() {
        // Private, but stable since GNOME 3.36; guard in case it moves.
        return Main.screenShield?._lockDialogGroup ?? null;
    }

    _playUnlock() {
        const duration = this._settings.get_int('duration');
        const effect = EFFECTS[this._settings.get_string('effect')] ?? EFFECTS.zoom;
        const curtainMode = this._settings.get_string('curtain');

        const curtain = this._curtain;
        if (curtain && curtainMode !== 'slide') {
            curtain.remove_transition('opacity');
            if (curtainMode === 'instant') {
                curtain.opacity = 0;
            } else {
                curtain.ease({
                    opacity: 0,
                    duration: Math.round(duration * 0.5),
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            }
        }

        const ui = Main.layoutManager.uiGroup;
        ui.remove_all_transitions();
        ui.set_pivot_point(0.5, 0.5);
        ui.scale_x = ui.scale_y = effect.scale ?? 1;
        ui.translation_y = effect.translationY ?? 0;
        ui.rotation_angle_x = effect.rotationX ?? 0;
        ui.opacity = effect.opacity ?? 255;

        ui.ease({
            ...IDENTITY,
            duration,
            mode: Clutter.AnimationMode.EASE_OUT_EXPO,
            onStopped: () => this._resetUi(),
        });
    }

    _resetUi() {
        const ui = Main.layoutManager.uiGroup;
        ui.remove_all_transitions();
        ui.set({...IDENTITY});
        ui.set_pivot_point(0, 0);
    }

    _restoreCurtain() {
        const curtain = this._curtain;
        if (!curtain)
            return;
        curtain.remove_transition('opacity');
        curtain.opacity = 255;
    }
}
