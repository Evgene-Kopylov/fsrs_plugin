/**
 * Ручное описание экспортов сгенерированного WASM-модуля (`wasm-lib/pkg`).
 * Позволяет типизировать вызовы WASM, когда сгенерированный pkg отсутствует
 * (CI, валидатор плагина). Синхронизация проверяется скриптом
 * `scripts/check-wasm-types.mjs` (`npm run lint:wasm`).
 */
declare module "*/wasm_lib" {
    export function add_or_update_cards(cards_json_array: string): string;

    export function add_or_update_cards_js(cards: unknown): string;

    export function card_to_fsrs_yaml(card_json: string): string;

    export function clear_cache(): void;

    export function compute_card_history(card_json: string, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function compute_current_state(card_json: string, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function create_frontmatter_with_fsrs_wrapped(card_json: string): string;

    export function extract_fsrs_from_frontmatter_wrapped(frontmatter: string): string;

    export function get_all_cards(): string;

    export function get_cache_size(): number;

    export function get_card_age_days(card_json: string, now_iso: string): string;

    export function get_current_time(): string;

    export function get_fsrs_yaml(): string;

    /**
     * Получает YAML строку после повторения карточки
     */
    export function get_fsrs_yaml_after_review(card_json: string, rating: number, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function get_heatmap_data(now_iso: string, weeks: number, locale: string): string;

    export function get_heatmap_reviews(now_iso: string, weeks: number): string;

    export function get_next_review_dates(card_json: string, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function get_retrievability(card_json: string, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function init_cache(): void;

    export function is_card_due(card_json: string, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function is_valid_table_field(field: string): boolean;

    export function parse_fsrs_parameters_yaml(yaml: string): string;

    export function parse_fsrs_table_block(source: string): string;

    export function parse_fsrs_yaml(yaml: string): string;

    export function query_cards(params_json: string, now_iso: string): string;

    export function query_cards_count(params_json: string, now_iso: string): string;

    export function remove_card(file_path: string): string;

    /**
     * Обновляет карточку FSRS на основе оценки
     */
    export function review_card(card_json: string, rating: number, now_str: string, parameters_json: string, default_stability: number, default_difficulty: number): string;

    export function set_cache_params(params_json: string): string;

    export function start(): void;

    export function validate_fsrs_card(card_json: string): string;

    export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

    export interface InitOutput {
        readonly memory: WebAssembly.Memory;
        readonly add_or_update_cards: (a: number, b: number) => [number, number];
        readonly add_or_update_cards_js: (a: unknown) => [number, number];
        readonly card_to_fsrs_yaml: (a: number, b: number) => [number, number];
        readonly clear_cache: () => void;
        readonly compute_card_history: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
        readonly compute_current_state: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
        readonly create_frontmatter_with_fsrs_wrapped: (a: number, b: number) => [number, number];
        readonly extract_fsrs_from_frontmatter_wrapped: (a: number, b: number) => [number, number];
        readonly get_all_cards: () => [number, number];
        readonly get_cache_size: () => number;
        readonly get_card_age_days: (a: number, b: number, c: number, d: number) => [number, number];
        readonly get_current_time: () => [number, number];
        readonly get_fsrs_yaml: () => [number, number];
        readonly get_fsrs_yaml_after_review: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number];
        readonly get_heatmap_data: (a: number, b: number, c: number, d: number, e: number) => [number, number];
        readonly get_heatmap_reviews: (a: number, b: number, c: number) => [number, number];
        readonly get_next_review_dates: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
        readonly get_retrievability: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
        readonly is_card_due: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
        readonly is_valid_table_field: (a: number, b: number) => number;
        readonly parse_fsrs_parameters_yaml: (a: number, b: number) => [number, number];
        readonly parse_fsrs_table_block: (a: number, b: number) => [number, number];
        readonly parse_fsrs_yaml: (a: number, b: number) => [number, number];
        readonly query_cards: (a: number, b: number, c: number, d: number) => [number, number];
        readonly query_cards_count: (a: number, b: number, c: number, d: number) => [number, number];
        readonly remove_card: (a: number, b: number) => [number, number];
        readonly review_card: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number];
        readonly set_cache_params: (a: number, b: number) => [number, number];
        readonly start: () => void;
        readonly validate_fsrs_card: (a: number, b: number) => [number, number];
        readonly init_cache: () => void;
        readonly __wbindgen_malloc: (a: number, b: number) => number;
        readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
        readonly __wbindgen_exn_store: (a: number) => void;
        readonly __externref_table_alloc: () => number;
        readonly __wbindgen_externrefs: WebAssembly.Table;
        readonly __wbindgen_free: (a: number, b: number, c: number) => void;
        readonly __wbindgen_start: () => void;
    }

    export type SyncInitInput = BufferSource | WebAssembly.Module;

    /**
     * Instantiates the given `module`, which can either be bytes or
     * a precompiled `WebAssembly.Module`.
     *
     * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
     *
     * @returns {InitOutput}
     */
    export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

    /**
     * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
     * for everything else, calls `WebAssembly.instantiate` directly.
     *
     * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
     *
     * @returns {Promise<InitOutput>}
     */
    export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
}

declare module "*/wasm_lib_base64" {
    export const WASM_BASE64: string;
}
