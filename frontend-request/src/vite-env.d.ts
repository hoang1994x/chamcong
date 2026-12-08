/// <reference types="vite/client" />

declare module '*.scss' {
    const content: { [className: string]: string };
    export default content;
}

declare module '*.css' {
    const content: { [className: string]: string };
    export default content;
}

declare module '*.png';
declare module '*.jpg';
declare module '*.jpeg';
declare module '*.svg';
declare module '*.webp';

declare module 'react-redux' {
    export interface DefaultRootState {
        [key: string]: any;
    }
    export function useSelector<TState = DefaultRootState, Selected = any>(
        selector: (state: TState) => Selected,
        equalityFn?: (left: Selected, right: Selected) => boolean,
    ): Selected;
    export function useDispatch<TDispatch = any>(): TDispatch;
    export const Provider: any;
}
