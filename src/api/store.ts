/**
 * The one store of the app.
 *
 * A store is created per browser session (see `StoreProvider`) so server
 * rendering never shares cache between requests.
 */

import { configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'

import { hadafApi } from './hadaf-api'
import draft from './slices/draft-slice'
import session from './slices/session-slice'
import ui from './slices/ui-slice'

export function makeStore() {
  return configureStore({
    reducer: {
      session,
      ui,
      draft,
      [hadafApi.reducerPath]: hadafApi.reducer,
    },
    middleware: (getDefault) =>
      getDefault({
        serializableCheck: {
          ignoredActions: [
            'session/setWarningModal',
            'session/tickWarning',
            'hadafApi/executeQuery/fulfilled',
            'hadafApi/executeQuery/rejected',
            'hadafApi/executeMutation/fulfilled',
            'hadafApi/executeMutation/rejected',
          ],
          ignoredPaths: ['hadafApi.queries', 'hadafApi.mutations'],
        },
      }).concat(hadafApi.middleware),
  })
}

export const store = makeStore()

export type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
