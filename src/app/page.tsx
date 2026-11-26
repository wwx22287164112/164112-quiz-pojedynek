"use client";
// Home page: nick form for a new player, otherwise "Witaj, {nick}" with a link to the games (PLAN section 8).
import Link from "next/link";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import NickForm from "@/components/NickForm";
import { useApi } from "@/hooks/useApi";

type Me = { id: number; nick: string };

export default function Home() {
  const { data: me, loading, error, errorStatus, reload } = useApi<Me>("/api/players/me");

  let content;
  if (loading) content = <LoadingState />;
  else if (me) {
    content = (
      <>
        <p className="fs-4">Witaj, {me.nick}!</p>
        <Link href="/gry" className="btn btn-primary">
          Przejdź do gier
        </Link>
      </>
    );
  } else if (errorStatus === 401) {
    // no player cookie yet: ask for a nick
    content = <NickForm onCreated={reload} />;
  } else content = <ErrorAlert message={error} onRetry={reload} />;

  return (
    <div className="py-4">
      <h1>Quiz-pojedynek</h1>
      <p className="lead">Zmierz się ze znajomym w quizie: 4 rundy po 3 pytania, gracie na zmianę.</p>
      {content}
    </div>
  );
}
