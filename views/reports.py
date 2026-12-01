import tkinter.messagebox as messagebox
from tkinter import filedialog
import customtkinter as ctk
from views.components import BreadcrumbHeader
from controllers.transaction_controller import TransactionController
from services.analytics_service import AnalyticsService
from services.import_export_service import ImportExportService
from matplotlib.figure import Figure
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
import matplotlib
matplotlib.use("Agg")  # Use non-interactive backend to prevent memory leaks


class ReportsView(ctk.CTkFrame):
    def __init__(self, master, nav_controller, **kwargs):
        super().__init__(master, fg_color="transparent", **kwargs)
        self.nav_controller = nav_controller
        self.figure_canvas = None  # Track matplotlib canvas widget for cleanup

        BreadcrumbHeader(
            self, nav_controller, [("🏠 Home", "Dashboard"), ("Reports", None)]
        ).pack(anchor="w", padx=20, pady=(20, 10))

        ctk.CTkLabel(
            self, text="Reports & Analytics",
            font=ctk.CTkFont(size=24, weight="bold")
        ).pack(anchor="w", padx=20, pady=(0, 5))

        ctk.CTkLabel(
            self, text="Real-time operational metrics, category inventory utilization, and executive PDF exports",
            font=ctk.CTkFont(size=12), text_color="gray60"
        ).pack(anchor="w", padx=20, pady=(0, 15))

        # Action buttons
        btn_frame = ctk.CTkFrame(self, fg_color="transparent")
        btn_frame.pack(anchor="e", padx=20, pady=(0, 10))
        ctk.CTkButton(
            btn_frame, text="📄 Export PDF Report", command=self.export_pdf,
            width=160, fg_color="#1f538d", hover_color="#14375e"
        ).pack(side="left", padx=(0, 8))
        ctk.CTkButton(
            btn_frame, text="🔄 Refresh Chart", command=self.refresh_chart,
            width=140, fg_color="gray40", hover_color="gray30"
        ).pack(side="left")

        # Chart container
        self.chart_frame = ctk.CTkFrame(self, corner_radius=12)
        self.chart_frame.pack(fill="both", expand=True, padx=20, pady=(0, 20))

        self.generate_chart()
        self.bind("<Destroy>", self._on_destroy)

    def _on_destroy(self, event):
        if event.widget == self:
            self._clear_canvas()

    def _clear_canvas(self):
        """Properly remove matplotlib canvas widget."""
        if self.figure_canvas is not None:
            try:
                self.figure_canvas.get_tk_widget().destroy()
            except Exception:
                pass
            self.figure_canvas = None

    def export_pdf(self):
        path = filedialog.asksaveasfilename(
            defaultextension=".pdf",
            filetypes=[("PDF files", "*.pdf")],
            initialfile="lms_analytics_report.pdf",
            title="Export Executive Analytics PDF"
        )
        if not path:
            return
        try:
            ImportExportService.generate_analytics_pdf(output_path=path)
            messagebox.showinfo("Export Successful", f"PDF Report generated at:\n{path}")
        except Exception as e:
            messagebox.showerror("Export Error", str(e))

    def refresh_chart(self):
        """Refresh the chart with latest data."""
        self._clear_canvas()
        for widget in self.chart_frame.winfo_children():
            widget.destroy()
        self.generate_chart()

    def generate_chart(self):
        try:
            stats = TransactionController.get_dashboard_stats()
            analytics = AnalyticsService.get_comprehensive_analytics()
        except Exception:
            stats = {'total_books': 0, 'total_members': 0, 'currently_issued': 0, 'overdue_books': 0}
            analytics = {'categories': []}

        labels = ['Total\nBooks', 'Registered\nMembers', 'Currently\nIssued', 'Overdue\nBooks']
        values = [
            stats['total_books'],
            stats['total_members'],
            stats['currently_issued'],
            stats['overdue_books']
        ]
        colors = ['#1f538d', '#2fa572', '#d68a27', '#c23b22']

        fig = Figure(figsize=(10, 4.5), dpi=100)
        bg_color = '#1e1e2e'
        fig.patch.set_facecolor(bg_color)

        ax1 = fig.add_subplot(121)
        ax1.set_facecolor('#2b2b3b')
        if all(v == 0 for v in values):
            ax1.text(0.5, 0.5, 'No operational data yet.', transform=ax1.transAxes, ha='center', va='center', color='gray')
        else:
            bars = ax1.bar(labels, values, color=colors, width=0.5, zorder=3)
            ax1.set_ylim(0, max(values) * 1.3 if max(values) > 0 else 5)
            for bar in bars:
                h = bar.get_height()
                ax1.annotate(f'{int(h)}', xy=(bar.get_x() + bar.get_width() / 2, h),
                             xytext=(0, 4), textcoords="offset points", ha='center', va='bottom',
                             color='white', fontsize=11, fontweight='bold')
            ax1.grid(axis='y', color='#444455', linestyle='--', linewidth=0.7, zorder=0)
            ax1.tick_params(colors='#cccccc', labelsize=9)
        for spine in ax1.spines.values():
            spine.set_edgecolor('#444455')
        ax1.set_title('Library Operations Snapshot', color='white', fontsize=12, pad=10, fontweight='bold')

        ax2 = fig.add_subplot(122)
        ax2.set_facecolor('#2b2b3b')
        cats = analytics.get('categories', [])[:6]
        if not cats:
            ax2.text(0.5, 0.5, 'No category data yet.', transform=ax2.transAxes, ha='center', va='center', color='gray')
        else:
            c_names = [str(c['category'])[:15] for c in cats]
            c_totals = [c['total_copies'] for c in cats]
            c_avail = [c['available_copies'] for c in cats]
            y_pos = list(range(len(c_names)))
            ax2.barh(y_pos, c_totals, color='#1f538d', label='Total Copies', height=0.5, zorder=3)
            ax2.barh(y_pos, c_avail, color='#2fa572', label='Available', height=0.3, zorder=4)
            ax2.set_yticks(y_pos)
            ax2.set_yticklabels(c_names, color='#cccccc', fontsize=9)
            ax2.invert_yaxis()
            ax2.grid(axis='x', color='#444455', linestyle='--', linewidth=0.7, zorder=0)
            ax2.tick_params(colors='#cccccc', labelsize=9)
            ax2.legend(facecolor='#1e1e2e', edgecolor='#444455', labelcolor='white', fontsize=8)
        for spine in ax2.spines.values():
            spine.set_edgecolor('#444455')
        ax2.set_title('Copies by Category (Total vs Available)', color='white', fontsize=12, pad=10, fontweight='bold')

        fig.tight_layout(pad=1.8)
        self.figure_canvas = FigureCanvasTkAgg(fig, master=self.chart_frame)
        self.figure_canvas.draw()
        self.figure_canvas.get_tk_widget().pack(fill="both", expand=True, padx=10, pady=10)
