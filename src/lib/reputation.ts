import { db } from "./db";

export async function reputationFor(userId: string) {
  const [completed, agg] = await Promise.all([
    db.teamMember.count({ where: { userId, status: "ACCEPTED", assignment: { status: "COMPLETED" } } }),
    db.feedback.aggregate({ where: { subjectId: userId }, _avg: { rating: true }, _count: { rating: true } }),
  ]);
  return { completed, avgRating: agg._avg.rating, ratings: agg._count.rating };
}
