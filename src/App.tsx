import { StoreProvider } from '@/components/store-provider'
import { PlanningDashboard } from '@/layouts/app-shell'

export default function App() {
  return (
    <StoreProvider>
      <PlanningDashboard />
    </StoreProvider>
  )
}
