import { useNavigate } from "react-router-dom"
import { Printer } from "lucide-react"
import { ResourceScreen } from "../components/ResourceScreen"
import { useT } from "../lib/i18n"
import { reservationsConfig } from "./configs"

/** All bookings: the generic list, plus "Print registration cards" for the
 *  ticked stays. New bookings come from the top bar's New booking. */
export default function Reservations() {
  const { t } = useT()
  const navigate = useNavigate()
  return (
    <ResourceScreen
      config={reservationsConfig}
      bulkActions={[{
        key: "print-grc",
        label: t("Print registration cards"),
        icon: <Printer className="size-4" aria-hidden />,
        run: (rows) => navigate(`/grc/print?names=${rows.map((r) => encodeURIComponent(r.name)).join(",")}`),
      }]}
    />
  )
}
