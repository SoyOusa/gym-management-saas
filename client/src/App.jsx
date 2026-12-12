import './App.css'
import DashboardLayout from './layouts/DashboardLayout'
import DashboardOverview from './pages/DashboardOverview'
import Login from './pages/Login'
import { useState } from 'react'
import Members from './pages/Members'

function App() {

  const [token, setToken] = useState(localStorage.getItem('token'))
  const [currentPage, setCurrentPage] = useState('Overview')

    if (!token) {
      return <Login />
    }

    return (
      <DashboardLayout
        currentPage = {currentPage}
        setCurrentPage = {setCurrentPage}
        >
          {currentPage ==='Overview' && <DashboardOverview/>}
          {currentPage ==='Members' && <Members/>}
        
      </DashboardLayout>
    )
}

export default App
