import React, { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useSelector } from "react-redux"
import styled from "styled-components"
import toast from "react-hot-toast"
import { Bar } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from "chart.js"
import {
  useAllProjectsOfUserQuery,
  useAllUserJoinedProjectsQuery,
  useProjectDetailsQuery,
} from "../redux/api/project"
import {
  useDeleteGoalMutation,
  useGetProjectGoalsQuery,
  useMarkGoalAsCompletedMutation,
  useNewGoalMutation,
} from "../redux/api/goals"
import type { Goal, Project, User } from "../types/types"

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const Container = styled.div`
  padding: 2rem;
  max-width: 1100px;
  margin: 0 auto;
`

const Grid = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1rem;
`

const Card = styled.li`
  border: 1px solid ${(p) => p.theme.primary}33;
  border-radius: 8px;
  padding: 1rem 1.25rem;
  cursor: pointer;
  transition: box-shadow 0.2s ease;
  &:hover {
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
  }
  h3 {
    margin: 0 0 0.5rem;
  }
  p {
    margin: 0.25rem 0;
    font-size: 0.9rem;
    opacity: 0.8;
  }
`

const Badge = styled.span<{ $tone: "green" | "amber" | "blue" }>`
  display: inline-block;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: white;
  background: ${(p) => ({ green: "#2f855a", amber: "#b7791f", blue: "#2b6cb0" })[p.$tone]};
`

const Form = styled.form`
  display: grid;
  grid-template-columns: 1fr 1.5fr 1fr auto;
  gap: 0.75rem;
  margin: 1rem 0 2rem;
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`

const Input = styled.input`
  padding: 0.55rem;
  border: 1px solid ${(p) => p.theme.primary};
  border-radius: 4px;
`

const Select = styled.select`
  padding: 0.55rem;
  border: 1px solid ${(p) => p.theme.primary};
  border-radius: 4px;
`

const Button = styled.button<{ $variant?: "danger" | "ghost" }>`
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid ${(p) => (p.$variant === "danger" ? "#c53030" : p.theme.primary)};
  background: ${(p) => (p.$variant === "danger" ? "#c53030" : p.$variant === "ghost" ? "transparent" : p.theme.primary)};
  color: ${(p) => (p.$variant === "ghost" ? p.theme.primary : "white")};
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`

const GoalRow = styled.li<{ $done: boolean }>`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1rem;
  border: 1px solid ${(p) => p.theme.primary}22;
  border-left: 4px solid ${(p) => (p.$done ? "#2f855a" : "#b7791f")};
  border-radius: 6px;
  margin-bottom: 0.75rem;
  h4 {
    margin: 0 0 0.25rem;
    text-decoration: ${(p) => (p.$done ? "line-through" : "none")};
  }
  p {
    margin: 0.2rem 0;
    font-size: 0.9rem;
    opacity: 0.8;
  }
`

const Actions = styled.div`
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
`

const Muted = styled.p`
  opacity: 0.7;
`

const idOf = (u: User | string | undefined) => (typeof u === "string" ? u : u?._id)

// "/goals" lists every project the user created or joined
const ProjectList: React.FC<{ userId?: string }> = ({ userId }) => {
  const navigate = useNavigate()
  const created = useAllProjectsOfUserQuery("")
  const joined = useAllUserJoinedProjectsQuery("")

  const projects = useMemo(() => {
    const all = [...(created.data?.projects ?? []), ...(joined.data?.projects ?? [])]
    // A project can appear in both lists; keep one copy of each
    return all.filter((p, i) => all.findIndex((q) => q._id === p._id) === i)
  }, [created.data, joined.data])

  if (created.isLoading || joined.isLoading) return <Muted>Loading projects…</Muted>
  if (created.isError && joined.isError) return <Muted>Could not load your projects. Please try again.</Muted>
  if (projects.length === 0)
    return <Muted>You aren't part of any project yet. Create one from a learning request to start tracking goals.</Muted>

  return (
    <Grid>
      {projects.map((p: Project) => (
        <Card key={p._id} onClick={() => navigate(`/goals/${p._id}`)}>
          <h3>{p.name}</h3>
          <p>
            {idOf(p.creator) === userId ? <Badge $tone="blue">Creator</Badge> : <Badge $tone="green">Member</Badge>}
          </p>
          <p>{p.members.length + 1} people · {p.goals?.length ?? 0} goals</p>
        </Card>
      ))}
    </Grid>
  )
}

// "/goals/:projectId" shows and manages one project's goals
const ProjectGoals: React.FC<{ projectId: string; userId?: string }> = ({ projectId, userId }) => {
  const navigate = useNavigate()
  const { data: projectData, isLoading: projectLoading, isError } = useProjectDetailsQuery(projectId)
  const { data: goalsData, isLoading: goalsLoading } = useGetProjectGoalsQuery({ id: projectId })
  const [newGoal, { isLoading: creating }] = useNewGoalMutation()
  const [markDone] = useMarkGoalAsCompletedMutation()
  const [deleteGoal] = useDeleteGoalMutation()

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [assignee, setAssignee] = useState("")

  if (projectLoading || goalsLoading) return <Muted>Loading goals…</Muted>
  if (isError || !projectData) return <Muted>Project not found.</Muted>

  const project = projectData.project
  const goals: Goal[] = goalsData?.goals ?? []
  const isCreator = idOf(project.creator) === userId
  const people: User[] = [project.creator, ...project.members].filter(Boolean) as User[]
  const completed = goals.filter((g) => g.completed).length

  // RTK Query mutations resolve to { data } or { error }; surface either as a toast
  const run = async (action: Promise<any>, success: string) => {
    const res = await action
    if (res.error) toast.error(res.error.data?.message || "Something went wrong")
    else toast.success(success)
    return !res.error
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return toast.error("Title and description are required")
    // The goal route expects JSON, so send a plain object rather than FormData
    const body = { projectId, title: title.trim(), description: description.trim(), assignedTo: assignee ? [assignee] : [] }
    const ok = await run(newGoal({ formData: body as unknown as FormData }), "Goal created")
    if (ok) {
      setTitle("")
      setDescription("")
      setAssignee("")
    }
  }

  const chartData = {
    labels: ["Completed", "Pending"],
    datasets: [
      {
        label: "Goals",
        data: [completed, goals.length - completed],
        backgroundColor: ["rgba(47, 133, 90, 0.7)", "rgba(183, 121, 31, 0.7)"],
      },
    ],
  }

  return (
    <>
      <h2>{project.name}: Goals</h2>
      <p>
        {completed} of {goals.length} completed
      </p>

      {isCreator && (
        <Form onSubmit={handleCreate}>
          <Input placeholder="Goal title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
          <Input
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
          />
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Assign to">
            <option value="">Assign to me</option>
            {people
              .filter((u) => u._id !== userId)
              .map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
          </Select>
          <Button type="submit" disabled={creating}>
            {creating ? "Adding…" : "Add Goal"}
          </Button>
        </Form>
      )}

      {goals.length === 0 ? (
        <Muted>No goals yet.{isCreator ? " Add the first one above." : ""}</Muted>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {goals.map((goal) => {
            const assignedToMe = goal.assignedTo.some((u) => idOf(u) === userId)
            return (
              <GoalRow key={goal._id} $done={goal.completed}>
                <div>
                  <h4>{goal.title}</h4>
                  <p>{goal.description}</p>
                  <p>
                    Assigned to: {goal.assignedTo.map((u) => (typeof u === "string" ? "member" : u.name)).join(", ")}
                  </p>
                </div>
                <Actions>
                  {goal.completed ? (
                    <Badge $tone="green">Done</Badge>
                  ) : assignedToMe ? (
                    <Button onClick={() => run(markDone({ id: goal._id, projectId }), "Goal completed")}>Mark done</Button>
                  ) : (
                    <Badge $tone="amber">Pending</Badge>
                  )}
                  {isCreator && (
                    <Button
                      $variant="danger"
                      onClick={() => window.confirm(`Delete "${goal.title}"?`) && run(deleteGoal({ id: goal._id }), "Goal deleted")}
                    >
                      Delete
                    </Button>
                  )}
                </Actions>
              </GoalRow>
            )
          })}
        </ul>
      )}

      {goals.length > 0 && (
        <div style={{ maxWidth: 480, margin: "2rem auto" }}>
          <Bar data={chartData} options={{ responsive: true, plugins: { title: { display: true, text: "Goal progress" } } }} />
        </div>
      )}

      <Button $variant="ghost" onClick={() => navigate("/goals")}>
        ← All projects
      </Button>
    </>
  )
}

const GoalsSection: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>()
  const userId: string | undefined = useSelector((state: any) => state.auth.user?._id)

  return (
    <Container>
      <h1>Project Goals</h1>
      {projectId ? <ProjectGoals projectId={projectId} userId={userId} /> : <ProjectList userId={userId} />}
    </Container>
  )
}

export default GoalsSection
