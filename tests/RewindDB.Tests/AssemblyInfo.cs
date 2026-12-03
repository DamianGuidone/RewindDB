using Xunit;

// Los presupuestos de rendimiento se miden con Stopwatch: la ejecución paralela
// de otras clases de tests introduce ruido y hace fallar la puerta 4 de la CI.
[assembly: CollectionBehavior(DisableTestParallelization = true)]
