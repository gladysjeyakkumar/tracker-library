
import { Link } from 'react-router-dom'
import PageLayout from '../components/PageLayout'

function NotFoundPage() {
  return (
    <PageLayout>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/records">Back to records</Link>
    </PageLayout>
  )
}

export default NotFoundPage
