export default function Dashboard() {
    return (
        <main className="p-6 space-y-4">
            <h1 className="text-2xl font-semibold">Личный кабинет</h1>
            <div className="grid sm:grid-cols-2 gap-4">
                <a className="p-4 rounded-xl bg-white shadow" href="/projects/new">Создать проект (Клиент)</a>
                <a className="p-4 rounded-xl bg-white shadow" href="/feed">Лента проектов (Исполнитель)</a>
            </div>
        </main>
    );
}
