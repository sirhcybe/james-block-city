# Tasks — Spec 011: Christmas City Theme, Church Square, and Nativity Mission

- [x] Write `spec.md`, `plan.md`, `tasks.md`, and `docs/decisions/ADR-014-christmas-nativity.md`
- [x] Extend `schema.ts`, extend `sea.json` width `72 → 78`, place `church.json` east of Parkside (`ox: 54, oy: 46`), add 8 `nativity-spot-*` markers, register in `world.ts`, and add `nativity-mission` + voice lines
- [x] Port `christmas.ts`, `nativity.ts`, and `jingle` SFX preset
- [x] Add `church` & Nativity icons to `icons.ts` / `menu.ts` using spec 009's `Pen`
- [x] Theme `ground.ts` (preserving screen-aligned tile baking), `boats.ts`, `buildings.ts`, `parkside.ts`, `props.ts`, `missionProps.ts`, `characters.ts`, and `hud.ts`
- [x] Winterize `TitleScene.ts` with winter sky, string lights, Church & hero trees, and falling snow
- [x] Port `collectSet`, `special` tier, `CollectSetHandler`, `updatePastor`, `HudScene` snow/bar/Church button, `CityScene` Nativity setup, and `debug.ts` hook
- [x] Update unit tests & port `christmas.test.ts` + `christmas.spec.ts`
- [x] Verify build, unit tests, lint, and Playwright E2E; tick all ACs and commit
