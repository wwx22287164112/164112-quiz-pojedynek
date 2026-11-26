"use client";
// Page switcher for paged lists. Pages are numbered from 1. Hidden when there is only one page.
import { Pagination } from "react-bootstrap";

type Props = { page: number; totalPages: number; onPageChange: (page: number) => void };

export default function PaginationBar({ page, totalPages, onPageChange }: Props) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <Pagination className="justify-content-center" aria-label="Stronicowanie">
      <Pagination.Prev disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Poprzednia
      </Pagination.Prev>
      {pages.map((p) => (
        <Pagination.Item key={p} active={p === page} onClick={() => onPageChange(p)}>
          {p}
        </Pagination.Item>
      ))}
      <Pagination.Next disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        Następna
      </Pagination.Next>
    </Pagination>
  );
}
