import './App.css'
import DashboardLayout from './layouts/DashboardLayout'
import DashboardOverview from './pages/DashboardOverview'
import Login from './pages/Login'
import { useState } from 'react'

function App() {

  const [token, setToken] = useState(
    localStorage.getItem('token'))

    if (!token) {
      return <Login />
    }

    return (
      <DashboardLayout>
        <DashboardOverview />
      </DashboardLayout>
    )
}

export default App
