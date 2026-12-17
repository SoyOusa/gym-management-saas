import { useEffect, useState } from 'react'
import { Search, Download, Eye, RefreshCw } from 'lucide-react'
import api from '../services/api'

function Payments() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [summary, setSummary] = useState(null)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [selectedPayment, setSelectedPayment] = useState(null)
  const [refunding, setRefunding] = useState(false)
  const [notification, setNotification] = useState({
    message: '',
    type: '',
  })
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')  

  useEffect(() => {
    fetchPayments()
    fetchSummary()
  }, [])

  const fetchPayments = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/payments')

      setPayments(response.data.payments || [])
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load payments.'
      )
    } finally {
      setLoading(false)
    }
  }

  const fetchSummary = async () => {
        try {
            setSummaryLoading(true)

            const response = await api.get('/payments/summary')

            setSummary(response.data)
        } catch (err) {
            console.error('Failed to load payment summary:', err)
        } finally {
            setSummaryLoading(false)
        }
  }

  const handleRefund = async () => {
    if (!selectedPayment) return

    const confirmed = window.confirm(
        'Are you sure you want to refund this payment? This action cannot be undone.'
    )

    if (!confirmed) return

    try {
        setRefunding(true)

        const response = await api.patch(
        `/payments/${selectedPayment._id}/refund`
        )

        const updatedPayment = response.data.payment

        setPayments((prevPayments) =>
        prevPayments.map((payment) =>
            payment._id === updatedPayment._id
            ? {
                ...payment,
                ...updatedPayment,
                member: payment.member,
                membership: payment.membership,
                }
            : payment
        )
        )

        setSelectedPayment((prev) => ({
        ...prev,
        status: updatedPayment.status,
        }))

        await fetchSummary()

        setNotification({
        message: 'Payment refunded successfully!',
        type: 'success',
        })

        setTimeout(() => {
        setNotification({ message: '', type: '' })
        }, 3000)
    } catch (err) {
        setNotification({
        message: err.response?.data?.message || 'Failed to refund payment.',
        type: 'error',
        })  

        setTimeout(() => {
        setNotification({ message: '', type: '' })
        }, 3000)
    } finally {
        setRefunding(false)
    }
  }

  const handleExportCSV = async () => {
    try {
        const response = await api.get('/payments/export', {
            params: {
                startDate: startDate || undefined,
                endDate: endDate || undefined,
            },
            responseType: 'blob',
        })

        const url = window.URL.createObjectURL(
        new Blob([response.data], { type: 'text/csv' })
        )

        const link = document.createElement('a')
        link.href = url
        link.setAttribute('download', 'payments.csv')

        document.body.appendChild(link)
        link.click()
        link.remove()

        window.URL.revokeObjectURL(url)
    } catch (err) {
        setNotification({
        message: 'Failed to export payments.',
        type: 'error',
        })

        setTimeout(() => {
        setNotification({ message: '', type: '' })
        }, 3000)
      }
    }

  const filteredPayments = payments.filter((payment) => {
    const memberName = `${payment.member?.firstName || ''} ${payment.member?.lastName || ''}`.toLowerCase()
    const email = (payment.member?.email || '').toLowerCase()
    const searchTerm = search.toLowerCase()

    const matchesSearch =
        memberName.includes(searchTerm) ||
        email.includes(searchTerm) ||
        (payment.transactionId || '').toLowerCase().includes(searchTerm)

    const matchesStatus =
        statusFilter === 'all' || payment.status === statusFilter

    const paymentDate = payment.createdAt
        ? new Date(payment.createdAt).toISOString().split('T')[0]
        : ''

    const matchesStartDate = !startDate || paymentDate >= startDate
    const matchesEndDate = !endDate || paymentDate <= endDate

    return matchesSearch && 
           matchesStatus &&
           matchesStartDate &&
           matchesEndDate
    })

  return (
    <div className="payments-page">
        {notification.message && (
            <div className={`subscription-toast ${notification.type}`}>
                <span>{notification.type === 'success' ? '✓' : '!'}</span>
                {notification.message}
            </div>
        )}
      <div className="page-header">
        <div>
          <h1>Payment Management</h1>
          <p>Track transactions, monitor revenue, and manage refunds.</p>
        </div>

        <button 
            className="payment-export-btn"
            onClick={handleExportCSV}
        >
            <Download size={17} />
            Export CSV
        </button>
      </div>

      <div className="payment-summary-grid">
        <div className="payment-summary-card">
            <span>Total Revenue</span>
            <h2>
            {summaryLoading ? '...' : `$${Number(summary?.netRevenue || 0).toFixed(2)}`}
            </h2>
            <small>Net revenue</small>
        </div>

        <div className="payment-summary-card">
            <span>Paid Payments</span>
            <h2>{summaryLoading ? '...' : summary?.paidPayments || 0}</h2>
            <small>Successful transactions</small>
        </div>

        <div className="payment-summary-card">
            <span>Pending Payments</span>
            <h2>{summaryLoading ? '...' : summary?.pendingPayments || 0}</h2>
            <small>Awaiting confirmation</small>
        </div>

        <div className="payment-summary-card">
            <span>Refunded Payments</span>
            <h2>{summaryLoading ? '...' : summary?.refundedPayments || 0}</h2>
            <small>Refunded transactions</small>
        </div>
      </div>

      <div className="payments-date-filters">
        <div>
            <label>From</label>
            <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            />
        </div>

        <div>
            <label>To</label>
            <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            />
        </div>
      </div>  
      <div className="payments-toolbar">
        <div className="payments-search">
            <Search size={18} />
            <input
            type="text"
            placeholder="Search by member, email, or transaction ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            />
        </div>

        <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="payments-status-filter"
        >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
        </select>
      </div>

      <div className="payments-table-container">
        <div className="payments-table-header">
            <h2>All Transactions</h2>
            <span>{filteredPayments.length} transactions</span>
        </div>

        {loading ? (
            <p className="payments-message">Loading payments...</p>
        ) : error ? (
            <p className="payments-error">{error}</p>
        ) : filteredPayments.length === 0 ? (
            <p className="payments-message">No payments found.</p>
        ) : (
            <div className="table-responsive">
            <table className="payments-table">
                <thead>
                <tr>
                    <th>Member</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
                </thead>

                <tbody>
                {filteredPayments.map((payment) => (
                    <tr key={payment._id}>
                    <td>
                        <div className="payment-member-name">
                        {payment.member?.firstName} {payment.member?.lastName}
                        </div>
                        <small>{payment.member?.email}</small>
                    </td>

                    <td>{payment.purpose || 'Membership'}</td>

                    <td>
                        {payment.currency || 'USD'}{' '}
                        {Number(payment.amount || 0).toFixed(2)}
                    </td>

                    <td>{payment.paymentMethod || '—'}</td>

                    <td>
                        {payment.createdAt
                        ? new Date(payment.createdAt).toLocaleDateString()
                        : '—'}
                    </td>

                    <td>
                        <span className={`payment-status ${payment.status}`}>
                        {payment.status}
                        </span>
                    </td>

                    <td>
                        <button
                        className="payment-view-btn"
                        onClick={() => setSelectedPayment(payment)}
                        title="View payment"
                        >
                        <Eye size={17} />
                        </button>
                    </td>
                    </tr>
                ))}
                </tbody>
            </table>
            </div> 
        )}
      </div>
      {selectedPayment && (
        <div
            className="member-modal-overlay"
            onClick={() => setSelectedPayment(null)}
        >
            <div
            className="member-modal"
            onClick={(e) => e.stopPropagation()}
            >
            <div className="member-modal-header">
                <h2>Payment Details</h2>
                <button onClick={() => setSelectedPayment(null)}>
                ×
                </button>
            </div>

            <div className="subscription-details">
                <div>
                <span>Member</span>
                <strong>
                    {selectedPayment.member?.firstName}{' '}
                    {selectedPayment.member?.lastName}
                </strong>
                </div>

                <div>
                <span>Email</span>
                <strong>{selectedPayment.member?.email || '—'}</strong>
                </div>

                <div>
                <span>Payment ID</span>
                <strong>{selectedPayment._id}</strong>
                </div>

                <div>
                <span>Amount</span>
                <strong>
                    {selectedPayment.currency || 'USD'}{' '}
                    {Number(selectedPayment.amount || 0).toFixed(2)}
                </strong>
                </div>

                <div>
                <span>Purpose</span>
                <strong>{selectedPayment.purpose || 'Membership'}</strong>
                </div>

                <div>
                <span>Payment Method</span>
                <strong>{selectedPayment.paymentMethod || '—'}</strong>
                </div>

                <div>
                <span>Transaction ID</span>
                <strong>{selectedPayment.transactionId || '—'}</strong>
                </div>

                <div>
                <span>Status</span>
                <strong>{selectedPayment.status}</strong>
                </div>

                <div>
                <span>Created At</span>
                <strong>
                    {selectedPayment.createdAt
                    ? new Date(selectedPayment.createdAt).toLocaleString()
                    : '—'}
                </strong>
                </div>

                <div>
                <span>Paid At</span>
                <strong>
                    {selectedPayment.paidAt
                    ? new Date(selectedPayment.paidAt).toLocaleString()
                    : '—'}
                </strong>
                </div>
            </div>

            {selectedPayment.status === 'paid' && (
                <div className="subscription-modal-actions">
                    <button
                    className="subscription-cancel-btn"
                    onClick={handleRefund}
                    disabled={refunding}
                    >
                    {refunding ? 'Processing Refund...' : 'Refund Payment'}
                    </button>
                </div>
            )}
          </div>
        </div>
        )}
    </div>
  )
}

export default Payments