import Doubts from '../components/Doubts'
import { PageHeader } from '../components/ui'
import { useMe } from '../hooks/useMe'

const EXAMPLES = { jee: ['Why does a skater spin faster with arms pulled in?', 'How do I choose between SN1 and SN2?', 'When is the integral of a product done by parts?', 'Why is the sky blue but the sunset red?'], neet: ['Why does a red blood cell have no nucleus?', 'How does the loop of Henle save water?', 'Why does a skater spin faster with arms pulled in?', 'How do I choose between SN1 and SN2?'] }
export default function AskPage() {
  const { user } = useMe()
  return (
    <div className="mx-auto grid w-full max-w-[820px] gap-6">
      <PageHeader title="Ask a doubt" intro="Write it the way you would ask a friend. You get an answer from the notes of JEEVERSE, and the notes themselves. You can ask a follow-up such as “why?”." />
      <Doubts examples={EXAMPLES[user.exam]} />
    </div>
  )
}
