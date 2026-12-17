import './App.css'
import DashboardLayout from './layouts/DashboardLayout'
import DashboardOverview from './pages/DashboardOverview'
import Login from './pages/Login'
import { useState } from 'react'
import Members from './pages/Members'
import MembershipPlans from './pages/MembershipPlans'
import Payments from './pages/Payments'
import Classes from './pages/Classes'
import Attendance from './pages/Attendance'
import Settings from './pages/Settings'
import Trainers from './pages/Trainers'

function App() {

  const [token, setToken] = useState(localStorage.getItem('token'))
  const [currentPage, setCurrentPage] = useState('Overview')
  const resetToken =
    new URLSearchParams(window.location.hash.slice(1)).get('resetToken') ||
    new URLSearchParams(window.location.search).get('resetToken')

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setCurrentPage('Overview')
    setToken(null)
  }

    if (!token || resetToken) {
      return (
        <Login
          initialResetToken={resetToken}
          onPasswordReset={handleLogout}
        />
      )
    }

    return (
      <DashboardLayout
        currentPage = {currentPage}
        setCurrentPage = {setCurrentPage}
        onLogout = {handleLogout}
        >
          {currentPage ==='Overview' && <DashboardOverview/>}
          {currentPage ==='Members' && <Members/>}
          {currentPage === 'Memberships' && <MembershipPlans />}
          {currentPage === 'Payments' && <Payments />}
          {currentPage === 'Classes' && <Classes />}
          {currentPage === 'Attendance' && <Attendance />}
          {currentPage === 'Settings' && <Settings />}
          {currentPage === 'Trainers' && <Trainers />}
        
      </DashboardLayout>
    )
}

export default App
