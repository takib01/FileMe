import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { db } from "@/utils/db";

interface NavBarProps {
  email: string;
  onLogout: () => void;
}

const NavBar = ({ email, onLogout }: NavBarProps) => {
  return (
    <header className="w-full border-b bg-gradient-to-b from-primary/5 to-transparent backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <nav className="container mx-auto flex items-center justify-between py-4">
        <a href="/" className="font-bold text-xl tracking-tight bg-gradient-to-r from-primary to-primary/60 text-transparent bg-clip-text" aria-label="FileMe home">FileMe</a>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" className="rounded-full px-4">{email}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { db.logout(); onLogout(); }}>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </header>
  );
};

export default NavBar;
