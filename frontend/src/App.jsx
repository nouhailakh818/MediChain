function App() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center">
      <div className="bg-white p-10 rounded-2xl shadow-lg text-center">

        <h1 className="text-5xl font-bold text-teal-600">
          MediChain
        </h1>

        <p className="text-gray-600 mt-4 text-lg">
          Gestion sécurisée des dossiers médicaux
        </p>

        <p className="text-gray-400 mt-2">
          Blockchain & e-Health
        </p>

        <button className="mt-6 bg-teal-600 text-white px-6 py-3
                           rounded-lg hover:bg-teal-700 transition">
          Se connecter
        </button>

      </div>
    </div>
  )
}

export default App