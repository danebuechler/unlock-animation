import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const EFFECTS = [
    ['zoom', 'Zoom in'],
    ['pop', 'Pop (shrink into place)'],
    ['rise', 'Rise up'],
    ['swing', 'Swing (3D tilt)'],
];

const CURTAINS = [
    ['fade', 'Fade out'],
    ['slide', 'Slide up (GNOME default)'],
    ['instant', 'Disappear instantly'],
];

export default class UnlockAnimationPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({title: 'Unlock animation'});
        page.add(group);

        const combo = (key, title, options) => {
            const row = new Adw.ComboRow({
                title,
                model: Gtk.StringList.new(options.map(o => o[1])),
            });
            const sync = () => {
                const i = options.findIndex(o => o[0] === settings.get_string(key));
                row.selected = Math.max(i, 0);
            };
            sync();
            settings.connect(`changed::${key}`, sync);
            row.connect('notify::selected', () =>
                settings.set_string(key, options[row.selected][0]));
            group.add(row);
        };

        combo('effect', 'Desktop effect', EFFECTS);
        combo('curtain', 'Lock screen exit', CURTAINS);

        const duration = new Adw.SpinRow({
            title: 'Duration',
            subtitle: 'Milliseconds',
            adjustment: new Gtk.Adjustment({lower: 100, upper: 2000, step_increment: 50}),
        });
        settings.bind('duration', duration, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(duration);

        window.add(page);
    }
}
