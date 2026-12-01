/**
 * View state shared by the whole shell: the plan filters and the toast.
 *
 * Keeping them in the store (instead of a React context) means a component deep
 * in the grid can change a filter without the provider re-rendering everything.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/** The three colour bands a completion percentage can fall into. */
export type StatusBand = 'on_track' | 'at_risk' | 'lagging'

export interface Filters {
  search: string
  office: 'all' | number
  cluster: 'all' | number
  /** Sub-city container the caller may reach; `all` keeps every container. */
  subcity: 'all' | number
  /** Inclusive ISO dates. Empty means "from the start of the quarter". */
  start: string
  end: string
  /** Keep only rows whose completion lands in this band. */
  status: 'all' | StatusBand
}

export interface UiState {
  filters: Filters
  toast: string
  /** Bumped on every notification so an identical message still re-renders. */
  toastSeq: number
}

const initialFilters: Filters = {
  search: '',
  office: 'all',
  cluster: 'all',
  subcity: 'all',
  start: '',
  end: '',
  status: 'all',
}
const initialState: UiState = { filters: initialFilters, toast: '', toastSeq: 0 }

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    patchFilters(state, action: PayloadAction<Partial<Filters>>) {
      state.filters = { ...state.filters, ...action.payload }
    },
    resetFilters(state) {
      state.filters = initialFilters
    },
    notify(state, action: PayloadAction<string>) {
      state.toast = action.payload
      state.toastSeq += 1
    },
    clearToast(state) {
      state.toast = ''
    },
  },
})

export const { patchFilters, resetFilters, notify, clearToast } = uiSlice.actions
export default uiSlice.reducer
