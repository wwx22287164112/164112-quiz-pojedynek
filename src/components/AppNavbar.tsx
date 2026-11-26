"use client";
// Top navigation; collapses into a hamburger menu below the md breakpoint.
import Link from "next/link";
import { Button, Container, Nav, Navbar } from "react-bootstrap";
import { apiFetch } from "@/lib/api/client";
import { useToast } from "@/components/ToastProvider";

/** isAdmin comes from the root layout, which reads the (httpOnly) admin cookie on the server. */
export default function AppNavbar({ isAdmin = false }: { isAdmin?: boolean }) {
  const { showToast } = useToast();

  async function logout() {
    try {
      await apiFetch("/api/admin/logout", { method: "POST" });
    } catch {
      showToast("Nie udało się wylogować", "danger");
      return;
    }
    // full page load: clears router-cached admin pages and re-renders the navbar
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard reload after logout
    window.location.assign("/");
  }

  return (
    <Navbar expand="md" bg="dark" data-bs-theme="dark" collapseOnSelect className="mb-4">
      <Container>
        <Navbar.Brand as={Link} href="/">
          Quiz-pojedynek
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navbar" label="Pokaż menu" />
        <Navbar.Collapse id="main-navbar">
          <Nav className="me-auto">
            <Nav.Link as={Link} href="/gry" eventKey="/gry">
              Moje gry
            </Nav.Link>
          </Nav>
          <Nav className="align-items-md-center">
            {isAdmin ? (
              <>
                <Nav.Link as={Link} href="/admin/pytania" eventKey="/admin/pytania">
                  Pytania
                </Nav.Link>
                <Nav.Link as={Link} href="/admin/kategorie" eventKey="/admin/kategorie">
                  Kategorie
                </Nav.Link>
                <Nav.Link as={Link} href="/admin/gry" eventKey="/admin/gry">
                  Gry
                </Nav.Link>
              </>
            ) : (
              <Nav.Link as={Link} href="/admin/pytania" eventKey="/admin">
                Panel admina
              </Nav.Link>
            )}
            {isAdmin && (
              <Button variant="outline-light" size="sm" className="ms-md-2 align-self-start" onClick={logout}>
                Wyloguj
              </Button>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
