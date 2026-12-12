
import { useEffect, useState } from 'react'
import { Calendar, CreditCard } from 'lucide-react'
import api from '../services/api'

function RecentPayments() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/payments')
        setPayments(response.data.payments.slice(0, 5))
      } catch (err) {
        setError(
          err.response?.data?.message || 'Failed to load recent payments.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [])

  const formatDate = (date) =>
    new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })

  const formatCurrency = (amount, currency = 'USD') =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount)

  return (
    <section className="analytics-card recent-payments-card">
      <div className="section-heading">
        <div>
          <h3>Recent Payments</h3>
          <p>Latest gym transactions</p>
        </div>
        <CreditCard size={20} />
      </div>

      {loading ? (
        <p className="dashboard-message">Loading payments...</p>
      ) : error ? (
        <p className="dashboard-error">{error}</p>
      ) : payments.length === 0 ? (
        <div className="chart-empty">
          <p>No payments found.</p>
          <span>New transactions will appear here.</span>
        </div>
      ) : (
        <div className="recent-payments-list">
          {payments.map((payment) => (
            <div className="recent-payment-row" key={payment._id}>
              <div className="payment-member-icon">
                <CreditCard size={18} />
              </div>

              <div className="payment-member-info">
                <strong>
                  {payment.member
                    ? `${payment.member.firstName} ${payment.member.lastName}`
                    : 'Unknown member'}
                </strong>
                <span>{payment.member?.email || 'No email available'}</span>
              </div>

              <div className="payment-date">
                <Calendar size={13} />
                <span>{formatDate(payment.createdAt)}</span>
              </div>

              <div className="payment-amount">
                <strong>
                  {formatCurrency(payment.amount, payment.currency)}
                </strong>
                <span className={`payment-status ${payment.status}`}>
                  {payment.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default RecentPayments
