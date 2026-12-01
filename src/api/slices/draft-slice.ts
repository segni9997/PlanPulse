/**
 * Unsaved weekly cells, keyed `actionId:sequence`.
 *
 * The grid edits in place but nothing leaves the browser until *Save*, so the
 * draft lives beside the server cache instead of inside it.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export interface PendingCell {
  value?: number
  remark?: string
  planned?: number
}

export interface DraftState {
  cells: Record<string, PendingCell>
}

const initialState: DraftState = { cells: {} }

export const cellKey = (actionId: number, sequence: number) => `${actionId}:${sequence}`

const draftSlice = createSlice({
  name: 'draft',
  initialState,
  reducers: {
    setCell(state, action: PayloadAction<{ actionId: number; sequence: number; patch: Partial<PendingCell> }>) {
      const { actionId, sequence, patch } = action.payload
      const key = cellKey(actionId, sequence)
      const existing = state.cells[key]
      state.cells[key] = {
        value: patch.value !== undefined ? patch.value : existing?.value,
        planned: patch.planned !== undefined ? patch.planned : existing?.planned,
        remark: patch.remark !== undefined ? patch.remark : existing?.remark,
      }
    },
    discardDrafts(state) {
      state.cells = {}
    },
    restoreDrafts(state, action: PayloadAction<Record<string, PendingCell>>) {
      state.cells = { ...state.cells, ...action.payload }
    },
  },
})

export const { setCell, discardDrafts, restoreDrafts } = draftSlice.actions
export default draftSlice.reducer
